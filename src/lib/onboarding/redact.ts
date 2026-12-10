/** Hard cap for one logged JSON value, in characters. */
export const MAX_LOG_CHARS = 4000;
const MAX_STRING = 500;
const MAX_DEPTH = 8;
const MAX_ARRAY = 20;
export const REDACTED = "[redacted]";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwd",
  "pass",
  "secret",
  "token",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "apikey",
  "authorization",
  "cookie",
  "setcookie",
  "card",
  "cardnumber",
  "pan",
  "cvv",
  "cvc",
  "creditcard",
  "clientsecret",
  "privatekey",
  "session",
  "sessiontoken",
  "auth",
  "stripesecret",
  "bearer",
  "xapikey",
  "passwordhash",
  "securitycode",
]);

const SECRET_VALUE =
  /(?:bearer\s+[a-z0-9\-._~+/]+=*|sk_(?:live|test)_[a-z0-9]+|pk_(?:live|test)_[a-z0-9]+|rk_(?:live|test)_[a-z0-9]+|eyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,})/gi;

function normalizeKey(key: string) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEYS.has(normalizeKey(key));
}

function luhn(digits: string) {
  let sum = 0;
  let alternate = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (alternate) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

function redactString(value: string): string {
  const withoutSecrets = value.replace(SECRET_VALUE, REDACTED);
  const withoutCards = withoutSecrets.replace(/\d[\d\s-]{11,22}\d/g, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length < 13 || digits.length > 19) return match;
    return luhn(digits) ? REDACTED : match;
  });
  if (withoutCards.length <= MAX_STRING) return withoutCards;
  return `${withoutCards.slice(0, MAX_STRING)}…`;
}

export function redactForLog(value: unknown, depth = 0, seen?: WeakSet<object>): unknown {
  const trail = seen ?? new WeakSet<object>();
  if (value == null) return value;
  if (typeof value === "string") return redactString(value);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  if (typeof value === "bigint") return REDACTED;
  if (typeof value === "function" || typeof value === "symbol") return REDACTED;
  if (depth >= MAX_DEPTH) return REDACTED;
  if (Array.isArray(value)) {
    if (trail.has(value)) return REDACTED;
    trail.add(value);
    return value.slice(0, MAX_ARRAY).map((item) => redactForLog(item, depth + 1, trail));
  }
  if (typeof value === "object") {
    if (trail.has(value)) return REDACTED;
    trail.add(value);
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      output[key] = isSensitiveKey(key) ? REDACTED : redactForLog(entry, depth + 1, trail);
    }
    return output;
  }
  return null;
}

export function summarizeForLog(value: unknown): unknown {
  const redacted = redactForLog(value);
  const json = JSON.stringify(redacted) ?? "null";
  if (json.length <= MAX_LOG_CHARS) return redacted;
  return {
    truncated: true,
    bytes: json.length,
    preview: redactString(json.slice(0, 500)),
  };
}
