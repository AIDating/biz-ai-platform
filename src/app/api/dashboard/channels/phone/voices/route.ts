import { phoneSetupContext, phoneSetupJson } from "@/lib/channels/phone-setup-http";
import { runListElevenLabsVoices } from "@/lib/channels/phone-setup-run";

/** Lists the tenant's ElevenLabs voices. The API key stays on the server. */
export async function POST(request: Request) {
  const context = await phoneSetupContext(request);
  return phoneSetupJson(await runListElevenLabsVoices(context));
}
