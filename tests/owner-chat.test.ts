import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type VisitorRow = {
  id: string;
  tenantId: string;
  anonKey: string;
  source: string;
  name: string;
  email: string;
  phone: string;
};

type ConversationRow = {
  id: string;
  tenantId: string;
  visitorId: string;
  channel: string;
  status: string;
  lastMessageAt: Date;
};

type MessageRow = {
  id: string;
  tenantId: string;
  conversationId: string;
  role: string;
  content: string;
  createdAt: Date;
};

const LIST_CONVERSATIONS_REPLY = [
  "- Daniel · +40722111222 · daniel@example.com · deschis · 1 Dec 2026",
  "",
  "▸ Found 1 conversations.",
].join("\n");

const GREETING_REPLY = "Hello! How can I help in the panel?";

const memory = vi.hoisted(() => {
  const visitors: VisitorRow[] = [];
  const conversations: ConversationRow[] = [];
  const messages: MessageRow[] = [];
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}-${++seq}`;

  function sortByCreatedAt(rows: MessageRow[], direction: "asc" | "desc") {
    return [...rows].sort((a, b) =>
      direction === "desc"
        ? b.createdAt.getTime() - a.createdAt.getTime()
        : a.createdAt.getTime() - b.createdAt.getTime(),
    );
  }

  const db = {
    visitor: {
      findFirst: async ({ where }: { where: { anonKey?: string } }) =>
        visitors.find((row) => row.anonKey === where.anonKey) ?? null,
      create: async ({ data }: { data: Omit<VisitorRow, "id"> }) => {
        const row = { id: nextId("vis"), ...data };
        visitors.push(row);
        return row;
      },
    },
    conversation: {
      findFirst: async ({
        where,
      }: {
        where: { visitorId?: string; channel?: string; status?: string };
      }) =>
        conversations.find(
          (row) =>
            (!where.visitorId || row.visitorId === where.visitorId) &&
            (!where.channel || row.channel === where.channel) &&
            (!where.status || row.status === where.status),
        ) ?? null,
      create: async ({ data }: { data: Omit<ConversationRow, "id"> }) => {
        const row = { id: nextId("con"), ...data };
        conversations.push(row);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id?: string };
        data: Partial<ConversationRow>;
      }) => {
        let count = 0;
        for (const row of conversations) {
          if (!where.id || row.id === where.id) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    message: {
      findMany: async ({
        where,
        orderBy,
        take,
      }: {
        where: { conversationId?: string };
        orderBy?: { createdAt?: "asc" | "desc" };
        take?: number;
      }) => {
        let rows = messages.filter(
          (row) => !where.conversationId || row.conversationId === where.conversationId,
        );
        rows = sortByCreatedAt(rows, orderBy?.createdAt === "desc" ? "desc" : "asc");
        if (typeof take === "number") rows = rows.slice(0, take);
        return rows;
      },
      create: async ({ data }: { data: Omit<MessageRow, "id" | "createdAt"> }) => {
        const row = {
          id: nextId("msg"),
          createdAt: new Date(Date.UTC(2026, 11, 31, 23, 0, seq)),
          ...data,
        };
        messages.push(row);
        return row;
      },
    },
    agentProfile: {
      findFirst: async () => ({
        businessName: "Test Studio",
        description: "Cuts",
        servicesJson: "[]",
        tone: "friendly",
        customInstructions: "",
        greeting: "Hi",
        enabled: true,
        slotMinutes: 30,
        timezone: "Europe/Bucharest",
      }),
    },
    availabilityRule: {
      findMany: async () => [],
    },
  };

  return { visitors, conversations, messages, db, nextId, resetSeq: () => { seq = 0; } };
});

vi.mock("@/lib/db", () => ({
  basePrisma: {},
  ensureConstraints: async () => {},
}));

vi.mock("@/lib/tenant-db", () => ({
  tenantDb: () => memory.db,
}));

vi.mock("@/lib/plan-access", () => ({
  getTenantPlan: async () => "premium",
}));

vi.mock("@/lib/fx-rate", () => ({
  quoteServices: async () => ({
    services: [],
    settings: {},
    quote: { ronPerGbp: 6, source: "fallback" },
    presented: [],
  }),
}));

function seedLongOwnerThread() {
  const visitor = {
    id: "vis-owner",
    tenantId: "tenant-a",
    anonKey: "owner:user-a",
    source: "dashboard",
    name: "Owner",
    email: "",
    phone: "",
  };
  const conversation = {
    id: "con-owner",
    tenantId: "tenant-a",
    visitorId: visitor.id,
    channel: "dashboard",
    status: "open",
    lastMessageAt: new Date("2026-12-01T10:00:00.000Z"),
  };
  memory.visitors.push(visitor);
  memory.conversations.push(conversation);

  // 20 completed turns = 40 messages. The last stored assistant reply listed conversations.
  for (let i = 0; i < 19; i += 1) {
    memory.messages.push({
      id: `msg-owner-${i}`,
      tenantId: "tenant-a",
      conversationId: conversation.id,
      role: "owner",
      content: `Earlier owner question ${i + 1}`,
      createdAt: new Date(Date.UTC(2026, 11, 1, 10, i, 0)),
    });
    memory.messages.push({
      id: `msg-asst-${i}`,
      tenantId: "tenant-a",
      conversationId: conversation.id,
      role: "assistant",
      content: `Earlier assistant answer ${i + 1}`,
      createdAt: new Date(Date.UTC(2026, 11, 1, 10, i, 30)),
    });
  }
  memory.messages.push({
    id: "msg-owner-list",
    tenantId: "tenant-a",
    conversationId: conversation.id,
    role: "owner",
    content: "List recent conversations",
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
  });
  memory.messages.push({
    id: "msg-asst-list",
    tenantId: "tenant-a",
    conversationId: conversation.id,
    role: "assistant",
    content: LIST_CONVERSATIONS_REPLY,
    createdAt: new Date("2026-12-01T12:00:30.000Z"),
  });
}

function lastUserContent(body: { messages?: { role?: string; content?: string }[] }) {
  const turns = body.messages ?? [];
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    if (turns[i]?.role === "user") return String(turns[i]?.content ?? "");
  }
  return "";
}

describe("owner chat history", () => {
  const previousKey = process.env.OPENAI_API_KEY;
  const previousFetch = globalThis.fetch;

  beforeEach(() => {
    memory.visitors.length = 0;
    memory.conversations.length = 0;
    memory.messages.length = 0;
    memory.resetSeq();
    process.env.OPENAI_API_KEY = "test-owner-chat-key";
    seedLongOwnerThread();
    globalThis.fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        messages?: { role?: string; content?: string }[];
      };
      const latest = lastUserContent(body);
      const greeting = /^(bună|hey|ce faci|hello|hi)(?:\s|$|[?!.,])/i.test(latest.trim());
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: greeting ? GREETING_REPLY : LIST_CONVERSATIONS_REPLY,
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;
  });

  afterEach(() => {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
    globalThis.fetch = previousFetch;
    vi.restoreAllMocks();
  });

  it("answers a new greeting from the latest owner message after the thread exceeds 40 messages", async () => {
    const { sendOwnerChatMessage } = await import("@/lib/owner-chat");
    const result = await sendOwnerChatMessage({
      tenantId: "tenant-a",
      userId: "user-a",
      text: "Bună",
      locale: "en",
    });

    const assistant = [...result.messages].reverse().find((row) => row.role === "assistant");
    expect(assistant?.content).toBe(GREETING_REPLY);
    expect(assistant?.content).not.toContain("Found 1 conversations");
    expect(assistant?.content).not.toContain("Daniel");

    const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>;
    const payload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      messages?: { role?: string; content?: string }[];
    };
    expect(lastUserContent(payload)).toBe("Bună");
  });

  it("does not replay list_conversations output for later greetings", async () => {
    const { sendOwnerChatMessage } = await import("@/lib/owner-chat");
    await sendOwnerChatMessage({
      tenantId: "tenant-a",
      userId: "user-a",
      text: "What is the agent status and profile?",
      locale: "en",
    });
    const second = await sendOwnerChatMessage({
      tenantId: "tenant-a",
      userId: "user-a",
      text: "Hey",
      locale: "en",
    });

    const assistant = [...second.messages].reverse().find((row) => row.role === "assistant");
    expect(assistant?.content).toBe(GREETING_REPLY);
    expect(assistant?.content).not.toBe(LIST_CONVERSATIONS_REPLY);

    const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>;
    const lastCall = fetchMock.mock.calls.at(-1);
    const payload = JSON.parse(String(lastCall?.[1]?.body ?? "{}")) as {
      messages?: { role?: string; content?: string }[];
    };
    expect(lastUserContent(payload)).toBe("Hey");
  });

  it("returns the new owner message, assistant reply, and timing without marking a read-only turn as mutated", async () => {
    const { sendOwnerChatMessage } = await import("@/lib/owner-chat");
    const result = await sendOwnerChatMessage({
      tenantId: "tenant-a",
      userId: "user-a",
      text: "Hello",
      locale: "en",
    });

    expect(result.mutated).toBe(false);
    expect(result.ownerMessage?.role).toBe("owner");
    expect(result.ownerMessage?.content).toBe("Hello");
    expect(result.reply?.role).toBe("assistant");
    expect(result.reply?.content).toBe(GREETING_REPLY);
    expect(result.timing.totalMs).toBeGreaterThanOrEqual(0);
    expect(result.timing.dbMs).toBeGreaterThanOrEqual(0);
    expect(result.timing.modelMs).toBeGreaterThanOrEqual(0);
    expect(result.messages.at(-2)?.id).toBe(result.ownerMessage?.id);
    expect(result.messages.at(-1)?.id).toBe(result.reply?.id);
  });
});

describe("owner chat mutation flag", () => {
  it("treats successful writes as dashboard mutations and reads as unchanged", async () => {
    const { ownerTurnMutated } = await import("@/lib/owner-tools");
    expect(
      ownerTurnMutated([{ ok: true, summary: "Listed", name: "list_appointments", mutated: false }]),
    ).toBe(false);
    expect(
      ownerTurnMutated([{ ok: true, summary: "Paused", name: "set_agent_enabled", mutated: true }]),
    ).toBe(true);
    expect(
      ownerTurnMutated([{ ok: false, summary: "Failed", name: "create_appointment", mutated: false }]),
    ).toBe(false);
    expect(
      ownerTurnMutated([{ ok: false, summary: "Partial", name: "set_appointment_status", mutated: true }]),
    ).toBe(true);
  });
});

describe("owner chat history merge", () => {
  it("keeps an in-flight turn when history arrives late and skips duplicate replies", async () => {
    const { appendOwnerChatMessages, mergeOwnerChatHistory } = await import("@/lib/owner-chat-messages");
    const history = [{ id: "h1", role: "assistant", content: "Salut", createdAt: "2026-01-01T00:00:00.000Z" }];
    const optimistic = { id: "optimistic-1", role: "owner", content: "Programări azi", createdAt: "2026-01-01T00:01:00.000Z" };
    expect(mergeOwnerChatHistory(history, [optimistic])).toEqual([...history, optimistic]);

    const persistedOwner = { id: "o2", role: "owner", content: "Programări azi", createdAt: "2026-01-01T00:01:01.000Z" };
    const reply = { id: "a2", role: "assistant", content: "Aveți 2 programări.", createdAt: "2026-01-01T00:01:02.000Z" };
    expect(mergeOwnerChatHistory([...history, persistedOwner, reply], [optimistic])).toEqual([
      ...history,
      persistedOwner,
      reply,
    ]);

    expect(appendOwnerChatMessages([...history, persistedOwner, reply], [persistedOwner, reply])).toEqual([
      ...history,
      persistedOwner,
      reply,
    ]);
  });

  it("keeps a repeated optimistic message when history only has an older copy", async () => {
    const { mergeOwnerChatHistory } = await import("@/lib/owner-chat-messages");
    const older = { id: "o1", role: "owner", content: "Salut", createdAt: "2026-01-01T00:00:00.000Z" };
    const optimistic = { id: "optimistic-2", role: "owner", content: "Salut", createdAt: "2026-01-01T00:02:00.000Z" };
    expect(mergeOwnerChatHistory([older], [optimistic])).toEqual([older, optimistic]);
  });
});
