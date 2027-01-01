import {
  CLIENT_KEY_EMAIL_PREFIX,
  CLIENT_KEY_PHONE_PREFIX,
  CLIENT_KEY_VISITOR_PREFIX,
  blockedClientMatches,
  decodeClientKeyParam,
  deriveClientKey,
  findBlockedClient,
  identityTokens,
  normalizeClientEmail,
  normalizePhoneDigits,
  parseClientKey,
  phoneFromChannelAnonKey,
  type ClientIdentityInput,
} from "@/lib/client-identity";
import { tenantDb } from "@/lib/tenant-db";

/**
 * Centralized Clients CRM rules for RedLine v1.1+.
 *
 * Grouping, phone/email normalization, client-key derivation, new vs returning,
 * and block matching live here so fields and UI can change without rewriting
 * booking or dashboard pages. `Client` rows are a staff overlay only.
 */

export {
  CLIENT_KEY_EMAIL_PREFIX,
  CLIENT_KEY_PHONE_PREFIX,
  CLIENT_KEY_VISITOR_PREFIX,
  blockedClientMatches,
  decodeClientKeyParam,
  deriveClientKey,
  findBlockedClient,
  identityTokens,
  normalizeClientEmail,
  normalizePhoneDigits,
  parseClientKey,
  phoneFromChannelAnonKey,
};
export type { ClientIdentityInput };

export type ClientKind = "new" | "returning";

export type ClientPreferences = {
  preferredWorker: string;
  preferredTime: string;
  notes: string;
};

export type ClientAppointmentRecord = {
  id: string;
  visitorId?: string | null;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  service: string;
  status: string;
  paymentStatus?: string;
  startsAt: Date | string;
  endsAt: Date | string;
  workerId?: string | null;
  workerName?: string;
  notes?: string;
  source?: string;
};

export type ClientLeadRecord = {
  id: string;
  visitorId?: string | null;
  name: string;
  phone: string;
  email: string;
  note?: string;
  status?: string;
  source?: string;
  createdAt?: Date | string;
};

export type ClientVisitorRecord = {
  id: string;
  name: string;
  phone: string;
  email: string;
  source?: string;
  createdAt?: Date | string;
};

export type ClientOverlayRecord = {
  id: string;
  clientKey: string;
  name: string;
  phone: string;
  email: string;
  preferencesJson: string;
  staffNotes: string;
  isBlocked: boolean;
  blockedReason: string;
  blockedAt?: Date | string | null;
};

export type GroupedClient = {
  clientKey: string;
  aliasKeys: string[];
  name: string;
  phone: string;
  email: string;
  visitorIds: string[];
  appointmentIds: string[];
  leadIds: string[];
  appointmentCount: number;
  lastVisitAt: string | null;
  kind: ClientKind;
  isBlocked: boolean;
  blockedReason: string;
  staffNotes: string;
  preferences: ClientPreferences;
  overlayId: string | null;
};

export type ClientConversationLink = {
  id: string;
  visitorId: string;
  channel: string;
  status: string;
  lastMessageAt: string;
  preview: string;
};

export type ClientProfile = GroupedClient & {
  appointments: ClientAppointmentRecord[];
  conversations: ClientConversationLink[];
  leads: ClientLeadRecord[];
  notificationsOptOut: boolean;
};

const CANCELLED_STATUSES = new Set(["cancelled"]);

export function encodeClientKeyParam(key: string): string {
  return encodeURIComponent(key);
}

export function clientProfilePath(key: string): string {
  return `/dashboard/clienti/${encodeClientKeyParam(key)}`;
}

export function parseClientPreferencesJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    const parsed = JSON.parse(String(raw || "{}")) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed;
  } catch {
    return {};
  }
}

export function parseClientPreferences(raw: string | null | undefined): ClientPreferences {
  const parsed = parseClientPreferencesJson(raw);
  return {
    preferredWorker: clip(parsed.preferredWorker, 80),
    preferredTime: clip(parsed.preferredTime, 80),
    notes: clip(parsed.notes, 500),
  };
}

export function clientNotificationsOptOut(raw: string | null | undefined): boolean {
  return parseClientPreferencesJson(raw).notificationsOptOut === true;
}

export function serializeClientPreferences(
  input: Partial<ClientPreferences> | null | undefined,
  existingJson?: string | null,
): string {
  const existing = parseClientPreferencesJson(existingJson);
  return JSON.stringify({
    ...existing,
    preferredWorker: clip(input?.preferredWorker ?? existing.preferredWorker, 80),
    preferredTime: clip(input?.preferredTime ?? existing.preferredTime, 80),
    notes: clip(input?.notes ?? existing.notes, 500),
  });
}

export function serializeClientNotificationsOptOut(existingJson: string | null | undefined, optedOut: boolean): string {
  const existing = parseClientPreferencesJson(existingJson);
  return JSON.stringify({
    ...existing,
    preferredWorker: clip(existing.preferredWorker, 80),
    preferredTime: clip(existing.preferredTime, 80),
    notes: clip(existing.notes, 500),
    notificationsOptOut: optedOut,
  });
}

export function canonicalClientKey(tokens: readonly string[]): string | null {
  const phone = tokens.find((token) => token.startsWith(CLIENT_KEY_PHONE_PREFIX) && token.length > CLIENT_KEY_PHONE_PREFIX.length);
  if (phone) return phone;
  const email = tokens.find((token) => token.startsWith(CLIENT_KEY_EMAIL_PREFIX) && token.length > CLIENT_KEY_EMAIL_PREFIX.length);
  if (email) return email;
  const visitor = tokens.find((token) => token.startsWith(CLIENT_KEY_VISITOR_PREFIX) && token.length > CLIENT_KEY_VISITOR_PREFIX.length);
  return visitor ?? null;
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isNonCancelled(status: string | null | undefined): boolean {
  return !CANCELLED_STATUSES.has(String(status ?? "").trim().toLowerCase());
}

/**
 * Returning = at least one earlier non-cancelled appointment for that client.
 * A first upcoming booking with no past visit stays `new`.
 */
export function clientKindFromHistory(
  appointments: readonly { status: string; startsAt: Date | string }[],
  now: Date = new Date(),
): ClientKind {
  const earlier = appointments.some((appointment) => {
    if (!isNonCancelled(appointment.status)) return false;
    const startsAt = asDate(appointment.startsAt);
    return Boolean(startsAt && startsAt.getTime() < now.getTime());
  });
  return earlier ? "returning" : "new";
}

type UnionFind = {
  parent: Map<string, string>;
};

function ufFind(uf: UnionFind, token: string): string {
  const parent = uf.parent.get(token) ?? token;
  if (parent !== token) {
    const root = ufFind(uf, parent);
    uf.parent.set(token, root);
    return root;
  }
  uf.parent.set(token, token);
  return token;
}

function ufUnion(uf: UnionFind, a: string, b: string) {
  const rootA = ufFind(uf, a);
  const rootB = ufFind(uf, b);
  if (rootA !== rootB) uf.parent.set(rootA, rootB);
}

function pickName(current: string, next: string): string {
  const candidate = next.trim();
  if (!candidate) return current;
  if (!current.trim()) return candidate;
  return current;
}

/**
 * Group Appointment, Lead, Visitor, and optional Client overlay rows into one
 * directory. Records that share a phone, email, or visitorId collapse together.
 */
export function groupClientRecords(input: {
  appointments?: readonly ClientAppointmentRecord[];
  leads?: readonly ClientLeadRecord[];
  visitors?: readonly ClientVisitorRecord[];
  overlays?: readonly ClientOverlayRecord[];
  now?: Date;
}): GroupedClient[] {
  const appointments = input.appointments ?? [];
  const leads = input.leads ?? [];
  const visitors = input.visitors ?? [];
  const overlays = input.overlays ?? [];
  const now = input.now ?? new Date();
  const uf: UnionFind = { parent: new Map() };

  type Node = {
    tokens: string[];
    name: string;
    phone: string;
    email: string;
    visitorId: string;
    appointment?: ClientAppointmentRecord;
    lead?: ClientLeadRecord;
    overlay?: ClientOverlayRecord;
  };
  const nodes: Node[] = [];

  const addNode = (node: Node) => {
    if (node.tokens.length === 0) return;
    for (const token of node.tokens) ufFind(uf, token);
    for (let i = 1; i < node.tokens.length; i += 1) ufUnion(uf, node.tokens[0]!, node.tokens[i]!);
    nodes.push(node);
  };

  for (const appointment of appointments) {
    addNode({
      tokens: identityTokens({
        phone: appointment.clientPhone,
        email: appointment.clientEmail,
        visitorId: appointment.visitorId,
      }),
      name: appointment.clientName,
      phone: appointment.clientPhone,
      email: appointment.clientEmail,
      visitorId: appointment.visitorId ?? "",
      appointment,
    });
  }
  for (const lead of leads) {
    addNode({
      tokens: identityTokens({ phone: lead.phone, email: lead.email, visitorId: lead.visitorId }),
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
      visitorId: lead.visitorId ?? "",
      lead,
    });
  }
  for (const visitor of visitors) {
    // Directory clients need a reachable phone or email. Name-only chat visitors
    // (including the dashboard owner thread) stay out until contact is saved.
    if (!normalizePhoneDigits(visitor.phone) && !normalizeClientEmail(visitor.email)) continue;
    addNode({
      tokens: identityTokens({ phone: visitor.phone, email: visitor.email, visitorId: visitor.id }),
      name: visitor.name,
      phone: visitor.phone,
      email: visitor.email,
      visitorId: visitor.id,
    });
  }
  for (const overlay of overlays) {
    const parsed = parseClientKey(overlay.clientKey);
    addNode({
      tokens: identityTokens({
        phone: overlay.phone,
        email: overlay.email,
        visitorId: parsed.kind === "visitor" ? parsed.value : null,
        clientKey: overlay.clientKey,
      }),
      name: overlay.name,
      phone: overlay.phone,
      email: overlay.email,
      visitorId: parsed.kind === "visitor" ? parsed.value : "",
      overlay,
    });
  }

  const groups = new Map<
    string,
    {
      tokens: Set<string>;
      name: string;
      phone: string;
      email: string;
      visitorIds: Set<string>;
      appointments: ClientAppointmentRecord[];
      leads: ClientLeadRecord[];
      overlay: ClientOverlayRecord | null;
    }
  >();

  for (const node of nodes) {
    const root = ufFind(uf, node.tokens[0]!);
    const group = groups.get(root) ?? {
      tokens: new Set<string>(),
      name: "",
      phone: "",
      email: "",
      visitorIds: new Set<string>(),
      appointments: [],
      leads: [],
      overlay: null,
    };
    for (const token of node.tokens) group.tokens.add(token);
    group.name = pickName(group.name, node.overlay?.name || node.name);
    if (!group.phone && node.phone.trim()) group.phone = node.phone.trim();
    if (!group.email && node.email.trim()) group.email = node.email.trim();
    if (node.visitorId) group.visitorIds.add(node.visitorId);
    if (node.appointment) group.appointments.push(node.appointment);
    if (node.lead) group.leads.push(node.lead);
    if (node.overlay) group.overlay = node.overlay;
    groups.set(root, group);
  }

  const result: GroupedClient[] = [];
  for (const group of groups.values()) {
    const aliasKeys = [...group.tokens].sort();
    const clientKey = canonicalClientKey(aliasKeys);
    if (!clientKey) continue;
    const uniqueAppointments = uniqueById(group.appointments);
    const activeAppointments = uniqueAppointments.filter((row) => isNonCancelled(row.status));
    const lastVisit = activeAppointments
      .map((row) => asDate(row.startsAt))
      .filter((value): value is Date => Boolean(value))
      .sort((a, b) => b.getTime() - a.getTime())[0];
    const overlay = group.overlay;
    result.push({
      clientKey,
      aliasKeys,
      name: overlay?.name?.trim() || group.name || group.phone || group.email || clientKey,
      phone: overlay?.phone?.trim() || group.phone,
      email: overlay?.email?.trim() || group.email,
      visitorIds: [...group.visitorIds],
      appointmentIds: uniqueAppointments.map((row) => row.id),
      leadIds: uniqueById(group.leads).map((row) => row.id),
      appointmentCount: activeAppointments.length,
      lastVisitAt: lastVisit ? lastVisit.toISOString() : null,
      kind: clientKindFromHistory(uniqueAppointments, now),
      isBlocked: Boolean(overlay?.isBlocked),
      blockedReason: overlay?.blockedReason ?? "",
      staffNotes: overlay?.staffNotes ?? "",
      preferences: parseClientPreferences(overlay?.preferencesJson),
      overlayId: overlay?.id ?? null,
    });
  }

  return result.sort((a, b) => {
    const aTime = a.lastVisitAt ?? "";
    const bTime = b.lastVisitAt ?? "";
    if (aTime !== bTime) return bTime.localeCompare(aTime);
    return a.name.localeCompare(b.name, "ro");
  });
}

export function findGroupedClient(clients: readonly GroupedClient[], rawKey: string): GroupedClient | null {
  const key = decodeClientKeyParam(rawKey);
  if (!key) return null;
  return clients.find((client) => client.clientKey === key || client.aliasKeys.includes(key)) ?? null;
}

export function filterClientDirectory(
  clients: readonly GroupedClient[],
  input: { query?: string; filter?: string },
): GroupedClient[] {
  const query = String(input.query ?? "").trim().toLowerCase();
  const queryDigits = query.replace(/\D/g, "");
  const filter = input.filter === "new" || input.filter === "returning" || input.filter === "blocked" ? input.filter : "all";
  return clients.filter((client) => {
    if (filter === "new" && client.kind !== "new") return false;
    if (filter === "returning" && client.kind !== "returning") return false;
    if (filter === "blocked" && !client.isBlocked) return false;
    if (!query) return true;
    const haystack = `${client.name} ${client.phone} ${client.email}`.toLowerCase();
    if (haystack.includes(query)) return true;
    if (queryDigits && normalizePhoneDigits(client.phone).includes(queryDigits)) return true;
    return false;
  });
}

export function appointmentMatchesBlocked(
  appointment: { visitorId?: string | null; clientPhone?: string; clientEmail?: string },
  blockedRows: readonly Pick<ClientOverlayRecord, "clientKey" | "phone" | "email" | "isBlocked">[],
): boolean {
  return Boolean(
    findBlockedClient(blockedRows, {
      visitorId: appointment.visitorId,
      phone: appointment.clientPhone,
      email: appointment.clientEmail,
    }),
  );
}

function uniqueById<T extends { id: string }>(rows: readonly T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    result.push(row);
  }
  return result;
}

function clip(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

async function loadTenantClientSources(tenantId: string) {
  const db = tenantDb(tenantId);
  const [appointments, leads, visitors, overlays, workers] = await Promise.all([
    db.appointment.findMany({
      include: { worker: true },
      orderBy: { startsAt: "desc" },
    }),
    db.lead.findMany({ orderBy: { createdAt: "desc" } }),
    db.visitor.findMany({ orderBy: { updatedAt: "desc" } }).then((rows) =>
      rows.map((visitor) => ({
        ...visitor,
        phone: visitor.phone || phoneFromChannelAnonKey(visitor.anonKey),
      })),
    ),
    db.client.findMany(),
    db.worker.findMany({ orderBy: { position: "asc" } }),
  ]);
  return { appointments, leads, visitors, overlays, workers };
}

function workerNameOf(
  worker: { customName: string; position: number } | null | undefined,
  locale: "ro" | "en",
): string {
  if (!worker) return "";
  if (worker.customName.trim()) return worker.customName.trim();
  return locale === "en" ? `Worker ${worker.position}` : `Lucrător ${worker.position}`;
}

export async function loadClientDirectory(tenantId: string, now: Date = new Date()): Promise<GroupedClient[]> {
  const { appointments, leads, visitors, overlays } = await loadTenantClientSources(tenantId);
  return groupClientRecords({
    appointments: appointments.map((row) => ({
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
      notes: row.notes,
      source: row.source,
    })),
    leads,
    visitors,
    overlays,
    now,
  });
}

export async function loadClientProfile(
  tenantId: string,
  rawKey: string,
  locale: "ro" | "en" = "ro",
  now: Date = new Date(),
): Promise<ClientProfile | null> {
  const db = tenantDb(tenantId);
  const { appointments, leads, visitors, overlays } = await loadTenantClientSources(tenantId);
  const grouped = groupClientRecords({
    appointments: appointments.map((row) => ({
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
      workerName: workerNameOf(row.worker, locale),
      notes: row.notes,
      source: row.source,
    })),
    leads,
    visitors,
    overlays,
    now,
  });
  const client = findGroupedClient(grouped, rawKey);
  if (!client) return null;

  const appointmentIds = new Set(client.appointmentIds);
  const leadIds = new Set(client.leadIds);
  const visitorIds = client.visitorIds;
  const history = appointments
    .filter((row) => appointmentIds.has(row.id))
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime())
    .map((row) => ({
      id: row.id,
      visitorId: row.visitorId,
      clientName: row.clientName,
      clientPhone: row.clientPhone,
      clientEmail: row.clientEmail,
      service: row.service,
      status: row.status,
      paymentStatus: row.paymentStatus,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      workerId: row.workerId,
      workerName: workerNameOf(row.worker, locale),
      notes: row.notes,
      source: row.source,
    }));

  const conversations =
    visitorIds.length === 0
      ? []
      : await db.conversation.findMany({
          where: { visitorId: { in: visitorIds } },
          include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
          orderBy: { lastMessageAt: "desc" },
          take: 40,
        });

  const matchingOverlays = overlays.filter(
    (row) => row.clientKey === client.clientKey || client.aliasKeys.includes(row.clientKey),
  );

  return {
    ...client,
    appointments: history,
    notificationsOptOut: matchingOverlays.some((row) => clientNotificationsOptOut(row.preferencesJson)),
    leads: leads.filter((lead) => leadIds.has(lead.id)),
    conversations: conversations.map((conversation) => ({
      id: conversation.id,
      visitorId: conversation.visitorId,
      channel: conversation.channel,
      status: conversation.status,
      lastMessageAt: conversation.lastMessageAt.toISOString(),
      preview: conversation.messages[0]?.content ?? "",
    })),
  };
}

export async function loadBlockedClients(tenantId: string): Promise<ClientOverlayRecord[]> {
  const rows = await tenantDb(tenantId).client.findMany({ where: { isBlocked: true } });
  return rows;
}

export async function isClientBlocked(tenantId: string, identity: ClientIdentityInput): Promise<boolean> {
  const blocked = await loadBlockedClients(tenantId);
  if (blocked.length === 0) return false;
  if (findBlockedClient(blocked, identity)) return true;
  const visitorId = String(identity.visitorId ?? "").trim();
  if (!visitorId) return false;
  const visitor = await tenantDb(tenantId).visitor.findFirst({ where: { id: visitorId } });
  if (!visitor) return false;
  return Boolean(
    findBlockedClient(blocked, {
      visitorId: visitor.id,
      phone: visitor.phone || phoneFromChannelAnonKey(visitor.anonKey) || identity.phone,
      email: visitor.email || identity.email,
    }),
  );
}

export function isSelfServiceBookingSource(source: string | null | undefined): boolean {
  const value = String(source ?? "").trim().toLowerCase();
  return value !== "dashboard";
}

async function findOverlayForClient(tenantId: string, client: GroupedClient) {
  const db = tenantDb(tenantId);
  const keys = [...new Set([client.clientKey, ...client.aliasKeys])];
  return db.client.findFirst({ where: { clientKey: { in: keys } } });
}

export async function saveClientOverlay(
  tenantId: string,
  rawKey: string,
  input: {
    staffNotes?: string;
    preferences?: Partial<ClientPreferences>;
    isBlocked?: boolean;
    blockedReason?: string;
  },
): Promise<GroupedClient | null> {
  const directory = await loadClientDirectory(tenantId);
  const client = findGroupedClient(directory, rawKey);
  if (!client) return null;
  const db = tenantDb(tenantId);
  const existing = await findOverlayForClient(tenantId, client);
  const nextBlocked = input.isBlocked ?? existing?.isBlocked ?? false;
  const blockedAt = nextBlocked ? existing?.blockedAt ?? new Date() : null;
  const data = {
    clientKey: client.clientKey,
    name: client.name.slice(0, 80),
    phone: client.phone.slice(0, 40),
    email: client.email.slice(0, 120),
    staffNotes: clip(input.staffNotes ?? existing?.staffNotes ?? client.staffNotes, 2000),
    preferencesJson: serializeClientPreferences(input.preferences ?? client.preferences, existing?.preferencesJson),
    isBlocked: nextBlocked,
    blockedReason: nextBlocked ? clip(input.blockedReason ?? existing?.blockedReason ?? "", 300) : "",
    blockedAt,
  };

  if (existing) {
    await db.client.updateMany({ where: { id: existing.id }, data });
  } else {
    await db.client.create({ data: { ...data, tenantId } });
  }
  const refreshed = await loadClientDirectory(tenantId);
  return findGroupedClient(refreshed, client.clientKey);
}

export async function annotateAppointmentsWithBlock<T extends { visitorId?: string | null; clientPhone?: string; clientEmail?: string }>(
  tenantId: string,
  appointments: readonly T[],
): Promise<(T & { clientBlocked: boolean })[]> {
  const blocked = await loadBlockedClients(tenantId);
  if (blocked.length === 0) return appointments.map((row) => ({ ...row, clientBlocked: false }));
  const visitorIds = [...new Set(appointments.map((row) => row.visitorId).filter((id): id is string => Boolean(id)))];
  const visitors =
    visitorIds.length === 0
      ? []
      : await tenantDb(tenantId).visitor.findMany({ where: { id: { in: visitorIds } } });
  const visitorById = new Map(visitors.map((visitor) => [visitor.id, visitor]));
  return appointments.map((row) => {
    const visitor = row.visitorId ? visitorById.get(row.visitorId) : null;
    const clientBlocked = Boolean(
      findBlockedClient(blocked, {
        visitorId: row.visitorId,
        phone: row.clientPhone || visitor?.phone,
        email: row.clientEmail || visitor?.email,
      }),
    );
    return { ...row, clientBlocked };
  });
}

/** Used by booking.ts without pulling tenantDb into unit tests that only need grouping. */
export async function assertSelfServiceClientAllowed(
  tenantId: string,
  input: ClientIdentityInput & { source?: string | null },
) {
  if (!isSelfServiceBookingSource(input.source)) return;
  if (await isClientBlocked(tenantId, input)) {
    const error = new Error("CLIENT_BLOCKED");
    error.name = "ClientBlockedError";
    throw error;
  }
}
