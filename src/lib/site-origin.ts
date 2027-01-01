/**
 * Public origin shown to owners and used in Twilio <Play> URLs.
 * NEXT_PUBLIC_SITE_URL wins so a custom domain is used instead of the
 * deployment host. A trailing slash is removed so paths join cleanly.
 */
export function configuredSiteOrigin(value: string | undefined | null): string | null {
  const trimmed = (value ?? "").trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  return trimmed;
}

export function originFromAbsoluteUrl(url: string, fallback = "http://127.0.0.1:43123") {
  try {
    return new URL(url).origin;
  } catch {
    return fallback;
  }
}

/** Production origin when configured, otherwise the origin of the inbound request. */
export function publicSiteOrigin(requestUrl?: string) {
  return configuredSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL) ?? originFromAbsoluteUrl(requestUrl ?? "");
}
