import { configuredSiteOrigin } from "@/lib/site-origin";

/**
 * Absolute origin for links in emails and other jobs that have no inbound request.
 * NEXT_PUBLIC_SITE_URL wins, then APP_URL / NEXT_PUBLIC_APP_URL, then the Vercel host.
 */
export function appOrigin(): string {
  const site = configuredSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (site) return site;
  const explicit = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`;
  return "http://127.0.0.1:43123";
}

export function billingPageUrl(): string {
  return `${appOrigin()}/dashboard/billing`;
}
