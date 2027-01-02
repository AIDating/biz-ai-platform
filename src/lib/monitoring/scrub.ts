const FILTERED = "[Filtered]";

const SENSITIVE_KEY =
  /name|phone|email|message|transcript|content|body|cookie|authorization|token|secret|password|passwd|session|auth|whatsapp|speech|text|note|client|visitor|payload|rawbody/i;

const SENSITIVE_HEADER =
  /cookie|authorization|token|secret|auth|signature|session|api[-_]?key|x-hub|x-twilio|stripe/i;

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_RE = /(?<!\w)(?:\+?\d[\d\s().-]{7,}\d)(?!\w)/g;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._\-+=/]+/gi;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9._-]+\.[A-Za-z0-9._-]+\b/g;

export type ScrubbableEvent = {
  user?: unknown;
  message?: string;
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  tags?: Record<string, unknown>;
  request?: {
    url?: string;
    method?: string;
    query_string?: unknown;
    cookies?: unknown;
    data?: unknown;
    headers?: Record<string, string>;
    env?: unknown;
  };
  breadcrumbs?: Array<{
    message?: string;
    data?: Record<string, unknown>;
    category?: string;
  }>;
  exception?: {
    values?: Array<{
      type?: string;
      value?: string;
    }>;
  };
  spans?: Array<{
    description?: string;
    data?: Record<string, unknown>;
  }>;
};

function stripQuery(url: string): string {
  const q = url.indexOf("?");
  const hash = url.indexOf("#");
  const cut = [q, hash].filter((index) => index >= 0).sort((a, b) => a - b)[0];
  return cut === undefined ? url : url.slice(0, cut);
}

function stripUrlQueries(value: string): string {
  return value.replace(/https?:\/\/[^\s"'<>]+/gi, (url) => stripQuery(url));
}

function redactString(value: string): string {
  return stripUrlQueries(value)
    .replace(EMAIL_RE, "[redacted-email]")
    .replace(BEARER_RE, "Bearer [redacted]")
    .replace(JWT_RE, "[redacted-token]")
    .replace(PHONE_RE, "[redacted-phone]");
}

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY.test(key) || SENSITIVE_HEADER.test(key);
}

export function scrubValue(value: unknown, key?: string): unknown {
  if (key && isSensitiveKey(key)) return FILTERED;
  if (typeof value === "string") {
    const cleaned = key && /^(url|from|to|href)$/i.test(key) ? stripQuery(value) : value;
    return redactString(cleaned);
  }
  if (Array.isArray(value)) return value.map((item) => scrubValue(item));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [childKey, childValue] of Object.entries(value as Record<string, unknown>)) {
      out[childKey] = scrubValue(childValue, childKey);
    }
    return out;
  }
  return value;
}

function scrubHeaders(headers: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!headers) return headers;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key] = SENSITIVE_HEADER.test(key) ? FILTERED : redactString(String(value));
  }
  return out;
}

/** Drop PII and secrets from a Sentry error event before it leaves the process. */
export function scrubSentryEvent<T extends ScrubbableEvent>(event: T): T {
  delete event.user;

  if (typeof event.message === "string") {
    event.message = redactString(event.message);
  }

  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.env;
    event.request.query_string = event.request.query_string ? FILTERED : event.request.query_string;
    if (typeof event.request.url === "string") {
      event.request.url = redactString(stripQuery(event.request.url));
    }
    event.request.headers = scrubHeaders(event.request.headers);
  }

  if (event.extra) {
    event.extra = scrubValue(event.extra) as Record<string, unknown>;
  }

  if (event.contexts) {
    event.contexts = scrubValue(event.contexts) as Record<string, unknown>;
  }

  if (event.tags) {
    event.tags = scrubValue(event.tags) as Record<string, unknown>;
  }

  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.map((crumb) => ({
      ...crumb,
      message: typeof crumb.message === "string" ? redactString(crumb.message) : crumb.message,
      data: crumb.data ? (scrubValue(crumb.data) as Record<string, unknown>) : crumb.data,
    }));
  }

  if (event.exception?.values) {
    event.exception.values = event.exception.values.map((entry) => ({
      ...entry,
      value: typeof entry.value === "string" ? redactString(entry.value) : entry.value,
    }));
  }

  if (event.spans) {
    event.spans = event.spans.map((span) => ({
      ...span,
      description: typeof span.description === "string" ? redactString(span.description) : span.description,
      data: span.data ? (scrubValue(span.data) as Record<string, unknown>) : span.data,
    }));
  }

  return event;
}

export function scrubSentryBreadcrumb<T extends { message?: string; data?: Record<string, unknown> }>(
  breadcrumb: T,
): T {
  if (typeof breadcrumb.message === "string") {
    breadcrumb.message = redactString(breadcrumb.message);
  }
  if (breadcrumb.data) {
    breadcrumb.data = scrubValue(breadcrumb.data) as Record<string, unknown>;
  }
  return breadcrumb;
}
