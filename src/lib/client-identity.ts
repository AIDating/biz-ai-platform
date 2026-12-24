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
  aliasKeys?: string[];
  visitorIds?: string[];
};

/** Digits-only phone used for `p:` keys and block matching. Romanian local forms become 40. */
export function normalizePhoneDigits(value: string | null | undefined): string {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) digits = `4${digits}`;
  if (digits.length === 9 && /^[237]/.test(digits)) digits = `40${digits}`;
  if (digits.length < 8 || digits.length > 15) return "";
  return digits;
}

/** Digits used for directory search, including partial local queries such as `0744`. */
export function phoneSearchDigits(value: string | null | undefined): string {
  const normalized = normalizePhoneDigits(value);
  if (normalized) return normalized;
  let digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `4${digits}`;
  return digits;
}

export function phoneFromVisitorKey(anonKey: string | null | undefined): string {
  const raw = String(anonKey ?? "").trim();
  const stripped = raw.replace(/^(wa-|phone-)/i, "");
  return normalizePhoneDigits(stripped);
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
  const visitorId = String(identity.visitorId ?? "").trim();
  if (visitorId && blocked.visitorIds?.includes(visitorId)) return true;
  if (incoming.size === 0) return false;
  const parsed = parseClientKey(blocked.clientKey);
  const stored = new Set(
    identityTokens({
      phone: blocked.phone,
      email: blocked.email,
      visitorId: parsed.kind === "visitor" ? parsed.value : null,
      clientKey: blocked.clientKey,
    }),
  );
  for (const alias of blocked.aliasKeys ?? []) stored.add(alias);
  for (const id of blocked.visitorIds ?? []) stored.add(`${CLIENT_KEY_VISITOR_PREFIX}${id}`);
  return [...stored].some((token) => incoming.has(token));
}

export function findBlockedClient<T extends BlockedIdentity>(
  blockedRows: readonly T[],
  identity: ClientIdentityInput,
): T | null {
  return blockedRows.find((row) => blockedClientMatches(row, identity)) ?? null;
}
