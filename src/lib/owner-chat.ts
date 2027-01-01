import "server-only";
import { getTenantPlan } from "@/lib/plan-access";
import { completeOwnerTurn } from "@/lib/owner-llm";
import { ownerTurnMutated, type OwnerToolResult } from "@/lib/owner-tools";
import { quoteServices } from "@/lib/fx-rate";
import { formatOpenings } from "@/lib/services";
import { tenantDb, type TenantClient } from "@/lib/tenant-db";
import type { ChatTurn } from "@/lib/llm/types";

const OWNER_CHANNEL = "dashboard";
const OWNER_CHAT_MODEL_HISTORY = 40;
const OWNER_CHAT_DISPLAY_HISTORY = 80;

/** Newest messages, returned oldest-first so the model and UI see the latest turn. */
async function recentOwnerChatMessages(db: TenantClient, conversationId: string, take: number) {
  const rows = await db.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows.reverse();
}

function toOwnerChatMessage(row: { id: string; role: string; content: string; createdAt: Date }): OwnerChatMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  };
}

export type OwnerChatMessage = {
  id: string;
  role: string;
  content: string;
  createdAt: string;
};

export type OwnerChatTurnTiming = {
  dbMs: number;
  modelMs: number;
  totalMs: number;
};

async function ensureOwnerConversation(tenantId: string, userId: string) {
  const db = tenantDb(tenantId);
  const anonKey = `owner:${userId}`;
  let visitor = await db.visitor.findFirst({ where: { anonKey } });
  if (!visitor) {
    visitor = await db.visitor.create({
      data: {
        tenantId,
        anonKey,
        source: OWNER_CHANNEL,
        name: "Owner",
        email: "",
        phone: "",
      },
    });
  }
  let conversation = await db.conversation.findFirst({
    where: { visitorId: visitor.id, channel: OWNER_CHANNEL, status: "open" },
    orderBy: { lastMessageAt: "desc" },
  });
  if (!conversation) {
    conversation = await db.conversation.create({
      data: {
        tenantId,
        visitorId: visitor.id,
        channel: OWNER_CHANNEL,
        status: "open",
        lastMessageAt: new Date(),
      },
    });
  }
  return { db, visitor, conversation };
}

export async function loadOwnerChat(tenantId: string, userId: string) {
  const { db, visitor, conversation } = await ensureOwnerConversation(tenantId, userId);
  const [rows, agent] = await Promise.all([
    recentOwnerChatMessages(db, conversation.id, OWNER_CHAT_DISPLAY_HISTORY),
    db.agentProfile.findFirst(),
  ]);
  return {
    conversationId: conversation.id,
    visitorId: visitor.id,
    agentEnabled: Boolean(agent?.enabled),
    businessName: agent?.businessName ?? "",
    messages: rows.map(toOwnerChatMessage) satisfies OwnerChatMessage[],
  };
}

export async function sendOwnerChatMessage(input: {
  tenantId: string;
  userId: string;
  text: string;
  locale: "ro" | "en";
}): Promise<{
  messages: OwnerChatMessage[];
  actions: OwnerToolResult[];
  mutated: boolean;
  ownerMessage: OwnerChatMessage | null;
  reply: OwnerChatMessage | null;
  timing: OwnerChatTurnTiming;
}> {
  const started = Date.now();
  const text = input.text.replace(/\u0000/g, "").trim().slice(0, 2000);
  if (!text) {
    const loaded = await loadOwnerChat(input.tenantId, input.userId);
    return {
      messages: loaded.messages,
      actions: [],
      mutated: false,
      ownerMessage: null,
      reply: null,
      timing: { dbMs: Date.now() - started, modelMs: 0, totalMs: Date.now() - started },
    };
  }

  const dbStarted = Date.now();
  const { db, conversation } = await ensureOwnerConversation(input.tenantId, input.userId);
  const agentPromise = db.agentProfile.findFirst();
  const [historyRows, agent, openings, plan, quoted] = await Promise.all([
    recentOwnerChatMessages(db, conversation.id, OWNER_CHAT_MODEL_HISTORY),
    agentPromise,
    db.availabilityRule.findMany(),
    getTenantPlan(input.tenantId),
    agentPromise.then((row) => {
      if (!row) throw new Error("missing_agent");
      return quoteServices(row.servicesJson, input.locale);
    }),
  ]);
  if (!agent) throw new Error("missing_agent");

  const ownerRow = await db.message.create({
    data: {
      tenantId: input.tenantId,
      conversationId: conversation.id,
      role: "owner",
      content: text,
    },
  });
  const dbMs = Date.now() - dbStarted;

  const turns: ChatTurn[] = [...historyRows, ownerRow]
    .filter((row) => row.role === "owner" || row.role === "assistant" || row.role === "visitor" || row.role === "user")
    .slice(-OWNER_CHAT_MODEL_HISTORY)
    .map((row) => ({
      role: row.role === "assistant" ? "assistant" : "user",
      content: row.content,
    }));

  const modelStarted = Date.now();
  const result = await completeOwnerTurn({
    tenantId: input.tenantId,
    latest: text,
    messages: turns,
    plan,
    context: {
      locale: input.locale,
      businessName: agent.businessName,
      description: agent.description,
      services: quoted.presented,
      hoursText: formatOpenings(openings, input.locale),
      tone: agent.tone,
      customInstructions: agent.customInstructions,
      greeting: agent.greeting,
      slotMinutes: agent.slotMinutes,
      timezone: agent.timezone,
      fx: { ronPerGbp: quoted.quote.ronPerGbp, source: quoted.quote.source },
    },
  });
  const modelMs = Date.now() - modelStarted;

  const actionBlock =
    result.actions.length > 0
      ? `\n\n${result.actions.map((action) => `▸ ${action.summary}`).join("\n")}`
      : "";
  const replyText = `${result.text.trim()}${actionBlock}`.trim();

  const persistStarted = Date.now();
  const assistantRow = await db.message.create({
    data: {
      tenantId: input.tenantId,
      conversationId: conversation.id,
      role: "assistant",
      content: replyText,
    },
  });
  await db.conversation.updateMany({
    where: { id: conversation.id },
    data: { lastMessageAt: new Date(), status: "open" },
  });
  const persistMs = Date.now() - persistStarted;

  const ownerMessage = toOwnerChatMessage(ownerRow);
  const reply = toOwnerChatMessage(assistantRow);
  const messages = [...historyRows, ownerRow, assistantRow]
    .slice(-OWNER_CHAT_DISPLAY_HISTORY)
    .map(toOwnerChatMessage);

  return {
    actions: result.actions,
    messages,
    mutated: ownerTurnMutated(result.actions),
    ownerMessage,
    reply,
    timing: {
      dbMs: dbMs + persistMs,
      modelMs,
      totalMs: Date.now() - started,
    },
  };
}
