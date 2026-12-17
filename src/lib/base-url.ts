import { headers } from "next/headers";
import { configuredSiteOrigin } from "@/lib/site-origin";

/**
 * Absolute URL of the running app, used to show the webhook address the owner
 * has to paste in WhatsApp or Twilio. NEXT_PUBLIC_SITE_URL wins when set, so a
 * custom domain is shown instead of the deployment host.
 */
export async function requestBaseUrl() {
  const configured = configuredSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (configured) return configured;
  const store = await headers();
  const proto = store.get("x-forwarded-proto") ?? "http";
  const host = store.get("x-forwarded-host") ?? store.get("host") ?? "127.0.0.1:43123";
  return `${proto}://${host}`;
}
