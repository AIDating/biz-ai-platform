import { phoneSetupContext, phoneSetupJson } from "@/lib/channels/phone-setup-http";
import { runConfigureTwilioWebhook } from "@/lib/channels/phone-setup-run";

/**
 * Sets the Twilio voice webhook to this tenant's URL.
 * The URL is computed on the server. The body only identifies the number.
 */
export async function POST(request: Request) {
  const context = await phoneSetupContext(request);
  return phoneSetupJson(await runConfigureTwilioWebhook(context));
}
