import { phoneSetupContext, phoneSetupJson } from "@/lib/channels/phone-setup-http";
import { runListTwilioNumbers } from "@/lib/channels/phone-setup-run";

/** Lists the tenant's Twilio incoming numbers. Premium, signed-in, rate-limited. */
export async function POST(request: Request) {
  const context = await phoneSetupContext(request);
  return phoneSetupJson(await runListTwilioNumbers(context));
}
