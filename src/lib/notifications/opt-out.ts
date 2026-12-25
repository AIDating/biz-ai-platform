import {
  deriveClientKey,
  identityTokens,
  normalizeClientEmail,
  normalizePhoneDigits,
  parseClientKey,
  type ClientIdentityInput,
} from "@/lib/client-identity";
import { clientNotificationsOptOut, serializeClientNotificationsOptOut } from "@/lib/clients";
import { basePrisma } from "@/lib/db";
import { loadTenantNotificationSettings } from "@/lib/notifications/config";
import { optOutConfirmationMessage } from "@/lib/notifications/templates";

const OPT_OUT_KEYWORDS = new Set(["stop", "dezabonare", "unsubscribe"]);
const OPT_IN_KEYWORDS = new Set(["start", "abonare"]);

export type OptOutCommand = "opt_out" | "opt_in";

export type ClientOptOutIdentity = ClientIdentityInput & {
  clientKey?: string | null;
  visitorIds?: readonly string[] | null;
  aliasKeys?: readonly string[] | null;
};

type OverlayIdentity = {
  clientKey: string;
  phone: string;
  email: string;
  preferencesJson: string;
};

/** Exact, case-insensitive match after trim. Extra words are ignored as a command. */
export function matchNotificationKeyword(text: string): OptOutCommand | null {
  const value = String(text ?? "").trim().toLowerCase();
  if (OPT_OUT_KEYWORDS.has(value)) return "opt_out";
  if (OPT_IN_KEYWORDS.has(value)) return "opt_in";
  return null;
}

function identityTokenSet(identity: ClientOptOutIdentity): Set<string> {
  const tokens = new Set(identityTokens(identity));
  for (const visitorId of identity.visitorIds ?? []) {
    for (const token of identityTokens({ visitorId })) tokens.add(token);
  }
  for (const aliasKey of identity.aliasKeys ?? []) {
    for (const token of identityTokens({ clientKey: aliasKey })) tokens.add(token);
  }
  return tokens;
}

export function overlayMatchesNotificationIdentity(overlay: OverlayIdentity, identity: ClientOptOutIdentity): boolean {
  const incoming = identityTokenSet(identity);
  if (incoming.size === 0) return false;
  const parsed = parseClientKey(overlay.clientKey);
  const stored = identityTokens({
    phone: overlay.phone,
    email: overlay.email,
    visitorId: parsed.kind === "visitor" ? parsed.value : null,
    clientKey: overlay.clientKey,
  });
  return stored.some((token) => incoming.has(token));
}

export function anyOverlayOptedOut(overlays: readonly OverlayIdentity[], identity: ClientOptOutIdentity): boolean {
  return overlays.some(
    (overlay) => clientNotificationsOptOut(overlay.preferencesJson) && overlayMatchesNotificationIdentity(overlay, identity),
  );
}

async function loadTenantOverlays(tenantId: string): Promise<OverlayIdentity[]> {
  return basePrisma.client.findMany({
    where: { tenantId },
    select: { clientKey: true, phone: true, email: true, preferencesJson: true },
  });
}

const ALIAS_CACHE_TTL_MS = 15_000;
const aliasRecordCache = new Map<string, { expires: number; records: string[][] }>();

async function loadAliasRecords(tenantId: string): Promise<string[][]> {
  const cached = aliasRecordCache.get(tenantId);
  if (cached && cached.expires > Date.now()) return cached.records;

  const [clients, appointments, leads, visitors] = await Promise.all([
    basePrisma.client.findMany({
      where: { tenantId },
      select: { clientKey: true, phone: true, email: true },
    }),
    basePrisma.appointment.findMany({
      where: { tenantId },
      select: { visitorId: true, clientPhone: true, clientEmail: true },
    }),
    basePrisma.lead.findMany({
      where: { tenantId },
      select: { visitorId: true, phone: true, email: true },
    }),
    basePrisma.visitor.findMany({
      where: { tenantId },
      select: { id: true, phone: true, email: true },
    }),
  ]);

  const records = [
    ...clients.map((row) => identityTokens({ phone: row.phone, email: row.email, clientKey: row.clientKey })),
    ...appointments.map((row) =>
      identityTokens({ phone: row.clientPhone, email: row.clientEmail, visitorId: row.visitorId }),
    ),
    ...leads.map((row) => identityTokens({ phone: row.phone, email: row.email, visitorId: row.visitorId })),
    ...visitors.map((row) => identityTokens({ phone: row.phone, email: row.email, visitorId: row.id })),
  ].filter((tokens) => tokens.length > 0);

  aliasRecordCache.set(tenantId, { expires: Date.now() + ALIAS_CACHE_TTL_MS, records });
  return records;
}

export function expandIdentityTokens(seed: Iterable<string>, records: readonly (readonly string[])[]): string[] {
  const tokens = new Set([...seed].filter(Boolean));
  let grew = true;
  while (grew) {
    grew = false;
    for (const record of records) {
      if (!record.some((token) => tokens.has(token))) continue;
      for (const token of record) {
        if (!tokens.has(token)) {
          tokens.add(token);
          grew = true;
        }
      }
    }
  }
  return [...tokens];
}

async function resolveIdentity(tenantId: string, input: ClientOptOutIdentity): Promise<ClientOptOutIdentity> {
  const identity: ClientOptOutIdentity = {
    ...input,
    visitorIds: [...new Set([...(input.visitorIds ?? []), String(input.visitorId ?? "").trim()].filter(Boolean))],
  };
  const seed = identityTokenSet(identity);
  if (seed.size === 0) return identity;

  const expanded = expandIdentityTokens(seed, await loadAliasRecords(tenantId));
  const visitorIds = expanded
    .filter((token) => token.startsWith("v:"))
    .map((token) => token.slice(2))
    .filter(Boolean);

  return {
    ...identity,
    aliasKeys: expanded,
    visitorIds: [...new Set([...(identity.visitorIds ?? []), ...visitorIds])],
    visitorId: identity.visitorId || visitorIds[0] || null,
    clientKey: identity.clientKey || deriveClientKey({ phone: identity.phone, email: identity.email, visitorId: identity.visitorId }),
  };
}

export async function findClientOptOut(tenantId: string, input: ClientOptOutIdentity): Promise<boolean> {
  const identity = await resolveIdentity(tenantId, input);
  const tokens = identityTokens(identity);
  if (tokens.length === 0 && !identity.phone && !identity.email) return false;
  const overlays = await loadTenantOverlays(tenantId);
  return anyOverlayOptedOut(overlays, identity);
}

export async function setClientNotificationsOptOut(input: {
  tenantId: string;
  phone?: string;
  email?: string;
  visitorId?: string | null;
  clientKey?: string;
  name?: string;
  optedOut: boolean;
}): Promise<{ clientKey: string } | null> {
  const identity = await resolveIdentity(input.tenantId, input);
  const clientKey =
    identity.clientKey ||
    deriveClientKey({ phone: identity.phone, email: identity.email, visitorId: identity.visitorId });
  if (!clientKey) return null;

  const phone = normalizePhoneDigits(identity.phone) ? String(identity.phone ?? "").slice(0, 40) : "";
  const email = normalizeClientEmail(identity.email) ? String(identity.email ?? "").slice(0, 120) : "";
  const overlays = await loadTenantOverlays(input.tenantId);
  const matching = overlays.filter((overlay) => overlayMatchesNotificationIdentity(overlay, { ...identity, clientKey }));

  if (matching.length === 0) {
    await basePrisma.client.create({
      data: {
        tenantId: input.tenantId,
        clientKey,
        name: String(input.name ?? "").slice(0, 80),
        phone,
        email,
        preferencesJson: serializeClientNotificationsOptOut("{}", input.optedOut),
      },
    });
    return { clientKey };
  }

  for (const overlay of matching) {
    const existing = await basePrisma.client.findFirst({
      where: { tenantId: input.tenantId, clientKey: overlay.clientKey },
    });
    if (!existing) continue;
    await basePrisma.client.updateMany({
      where: { id: existing.id, tenantId: input.tenantId },
      data: {
        preferencesJson: serializeClientNotificationsOptOut(existing.preferencesJson, input.optedOut),
        phone: existing.phone || phone,
        email: existing.email || email,
        name: existing.name || String(input.name ?? "").slice(0, 80),
      },
    });
  }

  const canonical = matching.find((overlay) => overlay.clientKey === clientKey);
  if (!canonical) {
    await basePrisma.client.create({
      data: {
        tenantId: input.tenantId,
        clientKey,
        name: String(input.name ?? "").slice(0, 80),
        phone,
        email,
        preferencesJson: serializeClientNotificationsOptOut("{}", input.optedOut),
      },
    });
  }

  return { clientKey };
}

export async function handleWhatsAppOptOutKeyword(input: {
  tenantId: string;
  phone: string;
  text: string;
}): Promise<{ handled: boolean; reply: string }> {
  const command = matchNotificationKeyword(input.text);
  if (!command) return { handled: false, reply: "" };
  const settings = await loadTenantNotificationSettings(input.tenantId);
  await setClientNotificationsOptOut({
    tenantId: input.tenantId,
    phone: input.phone,
    optedOut: command === "opt_out",
  });
  return {
    handled: true,
    reply: optOutConfirmationMessage(settings.language, command === "opt_out"),
  };
}
