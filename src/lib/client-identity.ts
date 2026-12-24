/**
 * Client-safe identity helpers. No database imports — UI and unit tests can
 * share the same phone/email/key rules as `src/lib/clients.ts`.
 */

export const CLIENT_KEY_PHONE_PREFIX = "p:";
export const CLIENT_KEY_EMAIL_PREFIX = "e:";
export const CLIENT_KEY_VISITOR_PREFIX = "v:";

export type ClientIdentityInput = {
  phone?: string | null;
  email?: string | null;
  visitorId?: string | null;
};

export type BlockedIdentity = {
  clientKey: string;
  phone: string;
  email: string;
  isBlocked: boolean;
};

const CHANNEL_ANON_PHONE = /^(?:wa|phone)-(\d+)$/;

/**
 * WhatsApp visitors use `wa-<digits>` and Phone AI visitors use `phone-<digits>`.
 * When `Visitor.phone` is still empty, those digits are the reachable identity.
 */
export function phoneFromChannelAnonKey(anonKey: string | null | undefined): string {
  const match = CHANNEL_ANON_PHONE.exec(String(anonKey ?? "").trim());
  if (!match) return "";
  return normalizePhoneDigits(match[1]) || match[1]!;
}

/** Digits-only phone used for `p:` keys and block matching. Romanian 0-prefix becomes 40. */
export function normalizePhoneDigits(value: string | null | undefined): string {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) digits = `4${digits}`;
  if (digits.length < 8 || digits.length > 15) return "";
  return digits;
}

export function normalizeClientEmail(value: string | null | undefined): string {
  const email = String(value ?? "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "";
  return email.slice(0, 120);
}

export function deriveClientKey(input: ClientIdentityInput): string | null {
  const phone = normalizePhoneDigits(input.phone);
  if (phone) return `${CLIENT_KEY_PHONE_PREFIX}${phone}`;
  const email = normalizeClientEmail(input.email);
  if (email) return `${CLIENT_KEY_EMAIL_PREFIX}${email}`;
  const visitorId = String(input.visitorId ?? "").trim();
  if (visitorId) return `${CLIENT_KEY_VISITOR_PREFIX}${visitorId}`;
  return null;
}

export function decodeClientKeyParam(raw: string | null | undefined): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseClientKey(raw: string | null | undefined): {
  kind: "phone" | "email" | "visitor" | "unknown";
  value: string;
  key: string;
} {
  const key = decodeClientKeyParam(raw);
  if (key.startsWith(CLIENT_KEY_PHONE_PREFIX)) {
    return { kind: "phone", value: key.slice(CLIENT_KEY_PHONE_PREFIX.length), key };
  }
  if (key.startsWith(CLIENT_KEY_EMAIL_PREFIX)) {
    return { kind: "email", value: key.slice(CLIENT_KEY_EMAIL_PREFIX.length), key };
  }
  if (key.startsWith(CLIENT_KEY_VISITOR_PREFIX)) {
    return { kind: "visitor", value: key.slice(CLIENT_KEY_VISITOR_PREFIX.length), key };
  }
  return { kind: "unknown", value: key, key };
}

export function identityTokens(input: ClientIdentityInput & { clientKey?: string | null }): string[] {
  const tokens = new Set<string>();
  const phone = normalizePhoneDigits(input.phone);
  if (phone) tokens.add(`${CLIENT_KEY_PHONE_PREFIX}${phone}`);
  const email = normalizeClientEmail(input.email);
  if (email) tokens.add(`${CLIENT_KEY_EMAIL_PREFIX}${email}`);
  const visitorId = String(input.visitorId ?? "").trim();
  if (visitorId) tokens.add(`${CLIENT_KEY_VISITOR_PREFIX}${visitorId}`);
  const stored = String(input.clientKey ?? "").trim();
  if (stored) {
    tokens.add(stored);
    const parsed = parseClientKey(stored);
    if (parsed.kind === "phone" && parsed.value) {
      tokens.add(`${CLIENT_KEY_PHONE_PREFIX}${normalizePhoneDigits(parsed.value) || parsed.value}`);
    }
    if (parsed.kind === "email" && parsed.value) {
      tokens.add(`${CLIENT_KEY_EMAIL_PREFIX}${normalizeClientEmail(parsed.value) || parsed.value}`);
    }
    if (parsed.kind === "visitor" && parsed.value) tokens.add(`${CLIENT_KEY_VISITOR_PREFIX}${parsed.value}`);
  }
  return [...tokens];
}

export function blockedClientMatches(blocked: BlockedIdentity, identity: ClientIdentityInput): boolean {
  if (!blocked.isBlocked) return false;
  const incoming = new Set(identityTokens(identity));
  if (incoming.size === 0) return false;
  const parsed = parseClientKey(blocked.clientKey);
  const stored = identityTokens({
    phone: blocked.phone,
    email: blocked.email,
    visitorId: parsed.kind === "visitor" ? parsed.value : null,
    clientKey: blocked.clientKey,
  });
  return stored.some((token) => incoming.has(token));
}

export function findBlockedClient<T extends BlockedIdentity>(
  blockedRows: readonly T[],
  identity: ClientIdentityInput,
): T | null {
  return blockedRows.find((row) => blockedClientMatches(row, identity)) ?? null;
}
