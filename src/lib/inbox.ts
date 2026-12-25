import {
  deriveClientKey,
  normalizePhoneDigits,
  phoneFromChannelAnonKey,
} from "@/lib/client-identity";
import {
  clientProfilePath,
  findGroupedClient,
  loadClientDirectory,
  loadClientProfile,
  type ClientAppointmentRecord,
  type ClientPreferences,
  type ClientProfile,
  type GroupedClient,
} from "@/lib/clients";
import { readChannelConfig, readChannelSecrets } from "@/lib/channels/store";
import { sendWhatsAppText } from "@/lib/channels/whatsapp";
import { tenantHasPremiumServices } from "@/lib/plan-access";
import { tenantDb } from "@/lib/tenant-db";

/**
 * Unified Inbox data layer for reception.
 *
 * Customer threads only: Website widget, WhatsApp, and Phone AI.
 * Internal owner dashboard chat stays out so reception sees client conversations.
 * Channel, status, and search filters plus WhatsApp 24h window math live here
 * so the UI can change without rewriting query rules.
 */

export const INBOX_CUSTOMER_CHANNELS = ["web_widget", "whatsapp", "phone"] as const;
export const INBOX_STATUSES = ["open", "handed_over", "closed"] as const;
export const OWNER_CHAT_CHANNEL = "dashboard";
export const WHATSAPP_CARE_WINDOW_MS = 24 * 60 * 60 * 1000;
export const INBOX_REPLY_MAX_CHARS = 2000;

export type InboxCustomerChannel = (typeof INBOX_CUSTOMER_CHANNELS)[number];
export type InboxChannelFilter = "all" | InboxCustomerChannel;
export type InboxConversationStatus = (typeof INBOX_STATUSES)[number];
export type InboxStatusFilter = "all" | InboxConversationStatus;

export type InboxVisitorRecord = {
  id: string;
  name: string;
  email: string;
  phone: string;
  anonKey: string;
  source?: string;
};

export type InboxMessageRecord = {
  id: string;
  role: string;
  content: string;
  createdAt: Date | string;
};

export type InboxConversationRecord = {
  id: string;
  channel: string;
  status: string;
  lastMessageAt: Date | string;
  visitor: InboxVisitorRecord;
  preview?: string;
  messageCount?: number;
  lastVisitorMessageAt?: Date | string | null;
};

export type WhatsAppCareWindow = {
  within24hWindow: boolean;
  windowExpiresAt: string | null;
  lastVisitorMessageAt: string | null;
};

export type InboxClientSummary = {
  clientKey: string | null;
  clientPath: string | null;
  name: string;
  phone: string;
  email: string;
  isBlocked: boolean;
  blockedReason: string;
  staffNotes: string;
  preferences: ClientPreferences;
  upcomingCount: number;
  pastCount: number;
  nextAppointment: {
    id: string;
    startsAt: string;
    service: string;
    status: string;
    workerName: string;
  } | null;
  upcomingAppointments: {
    id: string;
    startsAt: string;
    service: string;
    status: string;
    workerName: string;
  }[];
};

export type InboxThreadSummary = {
  id: string;
  channel: InboxCustomerChannel;
  status: string;
  lastMessageAt: string;
  preview: string;
  messageCount: number;
  visitorName: string;
  visitorPhone: string;
  visitorEmail: string;
  anonKey: string;
  client: InboxClientSummary;
  whatsappWindow: WhatsAppCareWindow | null;
};

export type InboxThreadDetail = InboxThreadSummary & {
  messages: { id: string; role: string; content: string; createdAt: string }[];
  timezone: string;
  whatsappConnected: boolean;
};

export type InboxFilters = {
  channel: InboxChannelFilter;
  status: InboxStatusFilter;
  query: string;
};

export type InboxCounts = {
  total: number;
  open: number;
  handedOver: number;
  closed: number;
};

const EMPTY_PREFERENCES: ClientPreferences = {
  preferredWorker: "",
  preferredTime: "",
  notes: "",
};

const CANCELLED_STATUSES = new Set(["cancelled"]);

export function isCustomerInboxChannel(channel: string | null | undefined): channel is InboxCustomerChannel {
  return (INBOX_CUSTOMER_CHANNELS as readonly string[]).includes(String(channel ?? ""));
}

export function isOwnerDashboardThread(input: { channel?: string | null; anonKey?: string | null }): boolean {
  const channel = String(input.channel ?? "").trim();
  const anonKey = String(input.anonKey ?? "").trim();
  return channel === OWNER_CHAT_CHANNEL || anonKey.startsWith("owner:");
}

export function isInboxConversationStatus(value: string | null | undefined): value is InboxConversationStatus {
  return (INBOX_STATUSES as readonly string[]).includes(String(value ?? ""));
}

export function parseInboxFilters(input: {
  channel?: string | string[] | null;
  status?: string | string[] | null;
  q?: string | string[] | null;
}): InboxFilters {
  const channelRaw = firstParam(input.channel);
  const statusRaw = firstParam(input.status);
  const query = firstParam(input.q).slice(0, 120);
  return {
    channel: isCustomerInboxChannel(channelRaw) ? channelRaw : "all",
    status: isInboxConversationStatus(statusRaw) ? statusRaw : "all",
    query,
  };
}

export function resolveInboxVisitorPhone(visitor: Pick<InboxVisitorRecord, "phone" | "anonKey">): string {
  const stored = String(visitor.phone ?? "").trim();
  if (stored) return stored;
  return phoneFromChannelAnonKey(visitor.anonKey);
}

/**
 * Staff WhatsApp replies must go to the Meta identity in `anonKey` (`wa-<digits>`).
 * `Visitor.phone` is mutable from the public widget and must not choose the destination.
 */
export function whatsappReplyDestination(visitor: Pick<InboxVisitorRecord, "anonKey">): string {
  const anonKey = String(visitor.anonKey ?? "").trim();
  if (!anonKey.startsWith("wa-")) return "";
  return phoneFromChannelAnonKey(anonKey);
}

export function inboxClientIdentity(visitor: InboxVisitorRecord) {
  return {
    visitorId: visitor.id,
    phone: resolveInboxVisitorPhone(visitor),
    email: visitor.email,
  };
}

export function whatsappCareWindow(
  lastVisitorMessageAt: Date | string | null | undefined,
  now: Date = new Date(),
): WhatsAppCareWindow {
  const last = asDate(lastVisitorMessageAt);
  if (!last) {
    return { within24hWindow: false, windowExpiresAt: null, lastVisitorMessageAt: null };
  }
  const expires = new Date(last.getTime() + WHATSAPP_CARE_WINDOW_MS);
  return {
    within24hWindow: now.getTime() < expires.getTime(),
    windowExpiresAt: expires.toISOString(),
    lastVisitorMessageAt: last.toISOString(),
  };
}

export function latestVisitorMessageAt(messages: readonly InboxMessageRecord[]): Date | null {
  let latest: Date | null = null;
  for (const message of messages) {
    if (message.role !== "visitor") continue;
    const created = asDate(message.createdAt);
    if (!created) continue;
    if (!latest || created.getTime() > latest.getTime()) latest = created;
  }
  return latest;
}

export function matchesInboxSearch(
  thread: {
    visitorName?: string;
    visitorPhone?: string;
    visitorEmail?: string;
    anonKey?: string;
    preview?: string;
    client?: Pick<InboxClientSummary, "name" | "phone" | "email">;
  },
  query: string,
): boolean {
  const needle = String(query ?? "").trim().toLowerCase();
  if (!needle) return true;
  const digits = needle.replace(/\D/g, "");
  const queryPhone = normalizePhoneDigits(needle) || digits;
  const haystack = [
    thread.visitorName,
    thread.visitorPhone,
    thread.visitorEmail,
    thread.preview,
    thread.client?.name,
    thread.client?.phone,
    thread.client?.email,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (haystack.includes(needle)) return true;
  const anonDigits = String(thread.anonKey ?? "").replace(/\D/g, "");
  if (queryPhone && anonDigits.includes(queryPhone)) return true;
  if (digits && anonDigits.includes(digits)) return true;
  if (queryPhone && normalizePhoneDigits(thread.visitorPhone).includes(queryPhone)) return true;
  if (queryPhone && normalizePhoneDigits(thread.client?.phone).includes(queryPhone)) return true;
  return false;
}

export function filterInboxThreads<T extends InboxThreadSummary>(
  threads: readonly T[],
  filters: InboxFilters,
): T[] {
  return threads.filter((thread) => {
    if (!isCustomerInboxChannel(thread.channel)) return false;
    if (isOwnerDashboardThread({ channel: thread.channel, anonKey: thread.anonKey })) return false;
    if (filters.channel !== "all" && thread.channel !== filters.channel) return false;
    if (filters.status !== "all" && thread.status !== filters.status) return false;
    return matchesInboxSearch(thread, filters.query);
  });
}

export function inboxCounts(threads: readonly Pick<InboxThreadSummary, "status">[]): InboxCounts {
  return {
    total: threads.length,
    open: threads.filter((thread) => thread.status === "open").length,
    handedOver: threads.filter((thread) => thread.status === "handed_over").length,
    closed: threads.filter((thread) => thread.status === "closed").length,
  };
}

export function emptyClientSummary(visitor: InboxVisitorRecord): InboxClientSummary {
  const identity = inboxClientIdentity(visitor);
  const clientKey = deriveClientKey(identity);
  return {
    clientKey,
    clientPath: clientKey ? clientProfilePath(clientKey) : null,
    name: visitor.name.trim() || identity.phone || visitor.email || "",
    phone: identity.phone,
    email: visitor.email.trim(),
    isBlocked: false,
    blockedReason: "",
    staffNotes: "",
    preferences: { ...EMPTY_PREFERENCES },
    upcomingCount: 0,
    pastCount: 0,
    nextAppointment: null,
    upcomingAppointments: [],
  };
}

export function summarizeClientForInbox(input: {
  visitor: InboxVisitorRecord;
  directory: readonly GroupedClient[];
  appointments: readonly ClientAppointmentRecord[];
  profile?: ClientProfile | null;
  now?: Date;
}): InboxClientSummary {
  const now = input.now ?? new Date();
  const fallback = emptyClientSummary(input.visitor);
  const grouped =
    (fallback.clientKey ? findGroupedClient(input.directory, fallback.clientKey) : null) ??
    input.directory.find((client) => client.visitorIds.includes(input.visitor.id)) ??
    null;
  const profile = input.profile ?? null;
  const clientKey = profile?.clientKey ?? grouped?.clientKey ?? fallback.clientKey;
  const phone = profile?.phone || grouped?.phone || fallback.phone;
  const email = profile?.email || grouped?.email || fallback.email;
  const appointments = profile?.appointments
    ? profile.appointments
    : input.appointments.filter((appointment) => {
        if (appointment.visitorId && grouped?.visitorIds.includes(appointment.visitorId)) return true;
        return appointmentBelongsToVisitor(appointment, input.visitor, phone);
      });
  const active = appointments.filter((appointment) => !CANCELLED_STATUSES.has(String(appointment.status).toLowerCase()));
  const upcoming = active
    .filter((appointment) => {
      const startsAt = asDate(appointment.startsAt);
      return Boolean(startsAt && startsAt.getTime() >= now.getTime());
    })
    .sort((a, b) => asDate(a.startsAt)!.getTime() - asDate(b.startsAt)!.getTime());
  const past = active.filter((appointment) => {
    const startsAt = asDate(appointment.startsAt);
    return Boolean(startsAt && startsAt.getTime() < now.getTime());
  });
  const next = upcoming[0] ?? null;
  return {
    clientKey,
    clientPath: clientKey ? clientProfilePath(clientKey) : null,
    name: profile?.name || grouped?.name || fallback.name,
    phone,
    email,
    isBlocked: Boolean(profile?.isBlocked ?? grouped?.isBlocked),
    blockedReason: profile?.blockedReason || grouped?.blockedReason || "",
    staffNotes: profile?.staffNotes || grouped?.staffNotes || "",
    preferences: profile?.preferences ?? grouped?.preferences ?? { ...EMPTY_PREFERENCES },
    upcomingCount: upcoming.length,
    pastCount: past.length,
    nextAppointment: next
      ? {
          id: next.id,
          startsAt: asIso(next.startsAt),
          service: next.service,
          status: next.status,
          workerName: next.workerName ?? "",
        }
      : null,
    upcomingAppointments: upcoming.slice(0, 4).map((appointment) => ({
      id: appointment.id,
      startsAt: asIso(appointment.startsAt),
      service: appointment.service,
      status: appointment.status,
      workerName: appointment.workerName ?? "",
    })),
  };
}

export function buildInboxThreadSummary(input: {
  conversation: InboxConversationRecord;
  directory: readonly GroupedClient[];
  appointments: readonly ClientAppointmentRecord[];
  now?: Date;
}): InboxThreadSummary | null {
  const conversation = input.conversation;
  if (!isCustomerInboxChannel(conversation.channel)) return null;
  if (isOwnerDashboardThread({ channel: conversation.channel, anonKey: conversation.visitor.anonKey })) return null;
  const lastMessageAt = asIso(conversation.lastMessageAt);
  const visitorPhone = resolveInboxVisitorPhone(conversation.visitor);
  const client = summarizeClientForInbox({
    visitor: conversation.visitor,
    directory: input.directory,
    appointments: input.appointments,
    now: input.now,
  });
  return {
    id: conversation.id,
    channel: conversation.channel,
    status: conversation.status || "open",
    lastMessageAt,
    preview: String(conversation.preview ?? "").trim(),
    messageCount: conversation.messageCount ?? 0,
    visitorName: conversation.visitor.name.trim() || client.name,
    visitorPhone,
    visitorEmail: conversation.visitor.email.trim(),
    anonKey: conversation.visitor.anonKey,
    client,
    whatsappWindow:
      conversation.channel === "whatsapp"
        ? whatsappCareWindow(conversation.lastVisitorMessageAt, input.now)
        : null,
  };
}

export async function loadInbox(
  tenantId: string,
  filters: InboxFilters = { channel: "all", status: "all", query: "" },
  now: Date = new Date(),
): Promise<{ threads: InboxThreadSummary[]; counts: InboxCounts; timezone: string }> {
  const db = tenantDb(tenantId);
  const [conversations, directory, appointments, agent] = await Promise.all([
    db.conversation.findMany({
      where: { channel: { in: [...INBOX_CUSTOMER_CHANNELS] } },
      orderBy: { lastMessageAt: "desc" },
      include: {
        visitor: true,
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
        _count: { select: { messages: true } },
      },
    }),
    loadClientDirectory(tenantId, now),
    db.appointment.findMany({
      include: { worker: true },
      orderBy: { startsAt: "asc" },
    }),
    db.agentProfile.findFirst(),
  ]);

  const ids = conversations.map((conversation) => conversation.id);
  const visitorMarks =
    ids.length === 0
      ? []
      : await db.message.groupBy({
          by: ["conversationId"],
          where: { conversationId: { in: ids }, role: "visitor" },
          _max: { createdAt: true },
        });
  const lastVisitorByConversation = new Map(
    visitorMarks.map((row) => [row.conversationId, row._max.createdAt ?? null]),
  );
  const appointmentRecords = appointments.map((row) => toAppointmentRecord(row));
  const allThreads = conversations
    .map((conversation) =>
      buildInboxThreadSummary({
        conversation: {
          id: conversation.id,
          channel: conversation.channel,
          status: conversation.status,
          lastMessageAt: conversation.lastMessageAt,
          preview: conversation.messages[0]?.content ?? "",
          messageCount: conversation._count.messages,
          lastVisitorMessageAt: lastVisitorByConversation.get(conversation.id) ?? null,
          visitor: conversation.visitor,
        },
        directory,
        appointments: appointmentRecords,
        now,
      }),
    )
    .filter((thread): thread is InboxThreadSummary => Boolean(thread));

  return {
    threads: filterInboxThreads(allThreads, filters),
    counts: inboxCounts(allThreads),
    timezone: agent?.timezone ?? "Europe/Bucharest",
  };
}

export async function loadInboxThread(
  tenantId: string,
  conversationId: string,
  locale: "ro" | "en" = "ro",
  now: Date = new Date(),
): Promise<InboxThreadDetail | null> {
  const db = tenantDb(tenantId);
  const conversation = await db.conversation.findFirst({
    where: { id: conversationId },
    include: {
      visitor: true,
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!conversation) return null;
  if (!isCustomerInboxChannel(conversation.channel)) return null;
  if (isOwnerDashboardThread({ channel: conversation.channel, anonKey: conversation.visitor.anonKey })) return null;

  const [directory, appointments, agent, whatsapp] = await Promise.all([
    loadClientDirectory(tenantId, now),
    db.appointment.findMany({ include: { worker: true }, orderBy: { startsAt: "asc" } }),
    db.agentProfile.findFirst(),
    conversation.channel === "whatsapp" ? whatsappConnectionState(tenantId) : Promise.resolve(false),
  ]);

  const identity = inboxClientIdentity(conversation.visitor);
  const clientKey = deriveClientKey(identity);
  const profile = clientKey ? await loadClientProfile(tenantId, clientKey, locale, now) : null;
  const summary = buildInboxThreadSummary({
    conversation: {
      id: conversation.id,
      channel: conversation.channel,
      status: conversation.status,
      lastMessageAt: conversation.lastMessageAt,
      preview: conversation.messages.at(-1)?.content ?? "",
      messageCount: conversation.messages.length,
      lastVisitorMessageAt: latestVisitorMessageAt(conversation.messages),
      visitor: conversation.visitor,
    },
    directory,
    appointments: appointments.map((row) => toAppointmentRecord(row, locale)),
    now,
  });
  if (!summary) return null;

  return {
    ...summary,
    client: summarizeClientForInbox({
      visitor: conversation.visitor,
      directory,
      appointments: appointments.map((row) => toAppointmentRecord(row, locale)),
      profile,
      now,
    }),
    messages: conversation.messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      createdAt: message.createdAt.toISOString(),
    })),
    timezone: agent?.timezone ?? "Europe/Bucharest",
    whatsappConnected: whatsapp,
  };
}

export async function updateInboxConversationStatus(input: {
  tenantId: string;
  conversationId: string;
  status: string;
}): Promise<{ ok: true } | { ok: false; error: "invalid_status" | "missing" | "not_premium" }> {
  if (!(await tenantHasPremiumServices(input.tenantId))) return { ok: false, error: "not_premium" };
  if (!isInboxConversationStatus(input.status)) return { ok: false, error: "invalid_status" };
  const db = tenantDb(input.tenantId);
  const conversation = await db.conversation.findFirst({
    where: { id: input.conversationId },
    include: { visitor: true },
  });
  if (!conversation) return { ok: false, error: "missing" };
  if (!isCustomerInboxChannel(conversation.channel)) return { ok: false, error: "missing" };
  if (isOwnerDashboardThread({ channel: conversation.channel, anonKey: conversation.visitor.anonKey })) {
    return { ok: false, error: "missing" };
  }
  await db.conversation.updateMany({
    where: { id: conversation.id },
    data: { status: input.status },
  });
  return { ok: true };
}

export async function sendInboxWhatsAppReply(input: {
  tenantId: string;
  conversationId: string;
  text: string;
  takeOver?: boolean;
  now?: Date;
  fetcher?: typeof fetch;
}): Promise<
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_premium"
        | "missing"
        | "not_whatsapp"
        | "empty"
        | "window_closed"
        | "not_connected"
        | "no_phone"
        | "send_failed";
    }
> {
  if (!(await tenantHasPremiumServices(input.tenantId))) return { ok: false, error: "not_premium" };
  const text = input.text.replace(/\u0000/g, "").trim().slice(0, INBOX_REPLY_MAX_CHARS);
  if (!text) return { ok: false, error: "empty" };

  const db = tenantDb(input.tenantId);
  const conversation = await db.conversation.findFirst({
    where: { id: input.conversationId },
    include: {
      visitor: true,
      messages: { orderBy: { createdAt: "desc" }, take: 80 },
    },
  });
  if (!conversation) return { ok: false, error: "missing" };
  if (conversation.channel !== "whatsapp") return { ok: false, error: "not_whatsapp" };
  if (isOwnerDashboardThread({ channel: conversation.channel, anonKey: conversation.visitor.anonKey })) {
    return { ok: false, error: "missing" };
  }

  const window = whatsappCareWindow(latestVisitorMessageAt(conversation.messages), input.now ?? new Date());
  if (!window.within24hWindow) return { ok: false, error: "window_closed" };

  const secrets = await readChannelSecrets(input.tenantId, "whatsapp");
  const phoneNumberId = secrets.fields.phoneNumberId ?? "";
  const accessToken = secrets.secrets.accessToken ?? "";
  if (!secrets.enabled || !phoneNumberId || !accessToken) return { ok: false, error: "not_connected" };

  const to = whatsappReplyDestination(conversation.visitor);
  if (!to) return { ok: false, error: "no_phone" };

  const now = input.now ?? new Date();
  const stored = await db.message.create({
    data: {
      tenantId: input.tenantId,
      conversationId: conversation.id,
      role: "staff",
      content: text,
    },
  });

  const sent = await sendWhatsAppText({
    phoneNumberId,
    accessToken,
    to,
    text,
    fetcher: input.fetcher,
  });
  if (!sent.ok) {
    await db.message.deleteMany({ where: { id: stored.id } });
    return { ok: false, error: "send_failed" };
  }

  await db.conversation.updateMany({
    where: { id: conversation.id },
    data: {
      lastMessageAt: now,
      status: input.takeOver === false ? conversation.status : "handed_over",
    },
  });
  return { ok: true };
}

export async function whatsappConnectionState(tenantId: string): Promise<boolean> {
  const config = await readChannelConfig(tenantId, "whatsapp");
  return Boolean(config.enabled && config.fields.phoneNumberId && config.secretHints.accessToken);
}

function appointmentBelongsToVisitor(
  appointment: ClientAppointmentRecord,
  visitor: InboxVisitorRecord,
  phone: string,
): boolean {
  if (appointment.visitorId && appointment.visitorId === visitor.id) return true;
  const appointmentPhone = normalizePhoneDigits(appointment.clientPhone);
  const visitorPhone = normalizePhoneDigits(phone || resolveInboxVisitorPhone(visitor));
  if (appointmentPhone && visitorPhone && appointmentPhone === visitorPhone) return true;
  const appointmentEmail = String(appointment.clientEmail ?? "").trim().toLowerCase();
  const visitorEmail = String(visitor.email ?? "").trim().toLowerCase();
  return Boolean(appointmentEmail && visitorEmail && appointmentEmail === visitorEmail);
}

function toAppointmentRecord(
  row: {
    id: string;
    visitorId: string | null;
    clientName: string;
    clientPhone: string;
    clientEmail: string;
    service: string;
    status: string;
    paymentStatus?: string;
    startsAt: Date;
    endsAt: Date;
    workerId: string | null;
    notes: string;
    source: string;
    worker?: { customName: string; position: number } | null;
  },
  locale: "ro" | "en" = "ro",
): ClientAppointmentRecord {
  const workerName = row.worker
    ? row.worker.customName.trim() || (locale === "en" ? `Worker ${row.worker.position}` : `Lucrător ${row.worker.position}`)
    : "";
  return {
    id: row.id,
    visitorId: row.visitorId,
    clientName: row.clientName,
    clientPhone: row.clientPhone,
    clientEmail: row.clientEmail,
    service: row.service,
    status: row.status,
    paymentStatus: row.paymentStatus,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    workerId: row.workerId,
    workerName,
    notes: row.notes,
    source: row.source,
  };
}

function firstParam(value: string | string[] | null | undefined): string {
  if (Array.isArray(value)) return String(value[0] ?? "").trim();
  return String(value ?? "").trim();
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function asIso(value: Date | string): string {
  const date = asDate(value);
  return date ? date.toISOString() : new Date(0).toISOString();
}
