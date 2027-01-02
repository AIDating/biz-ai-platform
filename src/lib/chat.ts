import type { ChannelId } from "@/lib/channels";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import { hasPremiumPlan } from "@/lib/billing";
import { getTenantPlan } from "@/lib/plan-access";
import { getLlm, llmMode } from "@/lib/llm";
import { LlmError } from "@/lib/llm/types";
import type { AgentContext } from "@/lib/llm/types";
import { quoteServices } from "@/lib/fx-rate";
import { formatOpenings } from "@/lib/services";
import { tenantDb } from "@/lib/tenant-db";
import { executeTool, saveLeadFromVisitor } from "@/lib/tools";
import { bookRequestedSlot, BookingConflictError, ClientBlockedError, isClientBlockedError, SlotUnavailableError } from "@/lib/booking";
import { bookingChannel, workerDisplayName } from "@/lib/booking-plan";
import { offerBooking } from "@/lib/booking-flow";
import { describeSlot, getAvailableSlots } from "@/lib/slots";
import { phoneFromChannelAnonKey } from "@/lib/client-identity";
import type { TenantClient } from "@/lib/tenant-db";

export type HandleInboundInput = {
  tenantId: string;
  channel: ChannelId;
  visitorKey: string;
  text: string;
  slotStartsAt?: string | null;
  workerId?: string | null;
  day?: string | null;
  durationMinutes?: number;
  stayDays?: number;
  locale?: "ro" | "en";
  contact?: { name?: string; phone?: string; email?: string; service?: string };
};

export type PublicSlot = ReturnType<typeof describeSlot>;
export type PublicWorker = { id: string; name: string; role: string; roleLabel: string; day: string };

async function recentConversationMessages(db: TenantClient, conversationId: string) {
  const rows = await db.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  return rows.reverse();
}

export async function handleInbound(input: HandleInboundInput) {
  const locale = input.locale === "en" ? "en" : "ro";
  const dict = locale === "en" ? en : ro;
  const db = tenantDb(input.tenantId);
  const agent = await db.agentProfile.findFirst();
  if (!agent) throw new Error("This business has no agent profile.");
  const openings = await db.availabilityRule.findMany();
  const text = input.text.replace(/\u0000/g, "").trim().slice(0, 2000);
  const bookingEnabled = hasPremiumPlan(await getTenantPlan(input.tenantId));

  let visitor = await db.visitor.findFirst({ where: { anonKey: input.visitorKey } });
  if (!visitor) {
    visitor = await db.visitor.create({
      data: {
        anonKey: input.visitorKey,
        source: input.channel,
        name: "",
        email: "",
        phone: "",
        tenantId: input.tenantId,
      },
    });
  }

  if (input.contact && bookingEnabled) {
    await executeTool(input.tenantId, visitor.id, {
      name: "save_lead",
      arguments: {
        name: input.contact.name ?? "",
        phone: input.contact.phone ?? "",
        email: input.contact.email ?? "",
        service: input.contact.service ?? "",
      },
    }, locale);
    visitor = (await db.visitor.findFirst({ where: { id: visitor.id } })) ?? visitor;
  }

  let conversation = await db.conversation.findFirst({
    where: { visitorId: visitor.id, channel: input.channel, status: { in: ["open", "handed_over"] } },
    orderBy: { lastMessageAt: "desc" },
  });
  if (!conversation) {
    conversation = await db.conversation.create({
      data: {
        visitorId: visitor.id,
        channel: input.channel,
        status: "open",
        lastMessageAt: new Date(),
        tenantId: input.tenantId,
      },
    });
  }

  if (text) {
    await db.message.create({
      data: {
        conversationId: conversation.id,
        role: "visitor",
        content: text,
        tenantId: input.tenantId,
      },
    });
    if (bookingEnabled && visitor.name && (visitor.phone || visitor.email)) {
      await saveLeadFromVisitor(db, visitor, text);
    }
  }

  const handedOver = conversation.status === "handed_over";
  const widgetBooking =
    input.channel === "web_widget" &&
    Boolean(input.slotStartsAt || (input.workerId && input.day && !text));
  if (handedOver && input.channel !== "phone" && !widgetBooking) {
    if (input.channel === "web_widget") {
      const latest = await db.message.findFirst({
        where: { conversationId: conversation.id },
        orderBy: { createdAt: "desc" },
      });
      if (latest?.content !== dict.chat.handedOver) {
        await db.message.create({
          data: {
            conversationId: conversation.id,
            role: "assistant",
            content: dict.chat.handedOver,
            tenantId: input.tenantId,
          },
        });
      }
    }
    await db.conversation.updateMany({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() },
    });
    const messages = await recentConversationMessages(db, conversation.id);
    const fresh = await db.visitor.findFirst({ where: { id: visitor.id } });
    return {
      reply: input.channel === "web_widget" ? dict.chat.handedOver : "",
      offline: false,
      mock: llmMode().id === "mock",
      needContact: false,
      slots: [],
      workers: [],
      visitor: {
        name: fresh?.name ?? "",
        phone: fresh?.phone ?? "",
        email: fresh?.email ?? "",
      },
      messages: messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
      })),
    };
  }

  const finish = async (
    reply: string,
    extra: { offline?: boolean; slots?: PublicSlot[]; workers?: PublicWorker[]; needContact?: boolean },
  ) => {
    await db.message.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: reply,
        tenantId: input.tenantId,
      },
    });
    await db.conversation.updateMany({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() },
    });
    const messages = await recentConversationMessages(db, conversation.id);
    const fresh = await db.visitor.findFirst({ where: { id: visitor.id } });
    return {
      reply,
      offline: Boolean(extra.offline),
      mock: llmMode().id === "mock",
      needContact: Boolean(extra.needContact),
      slots: extra.slots ?? [],
      workers: extra.workers ?? [],
      visitor: {
        name: fresh?.name ?? "",
        phone: fresh?.phone ?? "",
        email: fresh?.email ?? "",
      },
      messages: messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
      })),
    };
  };

  if (!agent.enabled) {
    const reply = dict.chat.offlineReply.replaceAll("{business}", agent.businessName);
    return finish(reply, { offline: true });
  }

  if (input.slotStartsAt && !bookingEnabled) {
    return finish(dict.chat.bookingUnavailable, { slots: [] });
  }

  const channel = bookingChannel(input.channel);
  if (input.workerId && input.day && !input.slotStartsAt && !text && bookingEnabled) {
    const offer = await offerBooking(input.tenantId, {
      channel,
      locale,
      day: input.day,
      workerId: input.workerId,
      limit: 8,
    });
    const reply = offer.slots.length
      ? dict.chat.pickSlot
      : dict.chat.noWorkersThatDay;
    return finish(reply, { slots: offer.slots, workers: offer.workers });
  }

  if (input.slotStartsAt) {
    const startsAt = new Date(input.slotStartsAt);
    const fresh = await db.visitor.findFirst({ where: { id: visitor.id } });
    const channelPhone = fresh?.phone || phoneFromChannelAnonKey(fresh?.anonKey);
    if (!fresh?.name || (!channelPhone && !fresh.email)) {
      return finish(dict.chat.needContact, { needContact: true });
    }
    try {
      const appointment = await bookRequestedSlot(input.tenantId, {
        startsAt,
        endsAt: startsAt,
        durationMinutes: input.durationMinutes,
        stayDays: input.stayDays,
        clientName: fresh.name,
        clientPhone: channelPhone,
        clientEmail: fresh.email,
        service: input.contact?.service ?? "",
        visitorId: fresh.id,
        source: channel,
        workerId: input.workerId || null,
      });
      const when = describeSlot(
        { startsAt: appointment.startsAt, endsAt: appointment.endsAt },
        agent.timezone,
        locale,
      );
      let workerName = "";
      if (appointment.workerId) {
        const worker = await db.worker.findFirst({ where: { id: appointment.workerId } });
        if (worker) workerName = workerDisplayName(worker, locale);
      }
      const reply = (workerName ? dict.chat.bookedWith : dict.chat.booked)
        .replaceAll("{business}", agent.businessName)
        .replaceAll("{when}", when.label)
        .replaceAll("{worker}", workerName);
      await saveLeadFromVisitor(db, fresh, text);
      return finish(reply, { slots: [] });
    } catch (error) {
      const alternatives = await getAvailableSlots(input.tenantId, {
        limit: 4,
        workerId: input.workerId || undefined,
      });
      const slots = alternatives.map((slot) => describeSlot(slot, agent.timezone, locale));
      const expected =
        error instanceof ClientBlockedError ||
        isClientBlockedError(error) ||
        error instanceof BookingConflictError ||
        error instanceof SlotUnavailableError;
      if (!expected) {
        const { captureException } = await import("@/lib/monitoring/capture");
        await captureException(error, { area: "booking" });
      }
      const reply =
        error instanceof ClientBlockedError || isClientBlockedError(error)
          ? dict.chat.clientBlocked
          : error instanceof BookingConflictError || error instanceof SlotUnavailableError
            ? dict.chat.slotTaken
            : dict.chat.failed;
      return finish(reply, { slots });
    }
  }

  if (!text) {
    return finish(dict.chat.emptyPrompt, {});
  }

  const quoted = await quoteServices(agent.servicesJson, locale);
  const context: AgentContext = {
    locale,
    businessName: agent.businessName,
    description: agent.description,
    services: quoted.presented,
    hoursText: formatOpenings(openings, locale),
    tone: agent.tone,
    customInstructions: agent.customInstructions,
    greeting: agent.greeting,
    slotMinutes: agent.slotMinutes,
    timezone: agent.timezone,
    fx: { ronPerGbp: quoted.quote.ronPerGbp, source: quoted.quote.source },
    bookingEnabled,
  };
  const history = await db.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  const slots: PublicSlot[] = [];
  const workers: PublicWorker[] = [];
  let blockedClient = false;
  try {
    const result = await getLlm().complete({
      context,
      messages: history
        .filter((message) => message.role === "visitor" || message.role === "assistant")
        .map((message) => ({
          role: message.role === "assistant" ? "assistant" : "user",
          content: message.content,
        })),
      execute: async (call) => {
        const output = await executeTool(input.tenantId, visitor.id, call, locale, input.channel);
        if (
          call.name === "book_appointment" &&
          output &&
          typeof output === "object" &&
          (output as { error?: string }).error === "client_blocked"
        ) {
          blockedClient = true;
          return { ok: false, error: "client_blocked", message: dict.chat.clientBlocked };
        }
        if (call.name === "list_slots" && output && typeof output === "object") {
          const listed = (output as { slots?: PublicSlot[] }).slots ?? [];
          const choices = (output as { workers?: PublicWorker[] }).workers ?? [];
          if (listed.length > 0) {
            slots.splice(0, slots.length, ...listed);
            workers.splice(0, workers.length);
          } else {
            slots.splice(0, slots.length);
            workers.splice(0, workers.length, ...choices);
          }
        }
        return output;
      },
    });
    if (blockedClient) return finish(dict.chat.clientBlocked, { slots: [], workers });
    const reply = result.text.trim() || dict.chat.fallback;
    return finish(reply, { slots, workers });
  } catch (error) {
    if (error instanceof LlmError) {
      return finish(dict.chat.modelError, {});
    }
    throw error;
  }
}
