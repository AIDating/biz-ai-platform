import { connection } from "next/server";
import { readSignedTtsAudio } from "@/lib/channels/tts-audio";
import { clientIp, rateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ publicKey: string }> };

/**
 * Twilio fetches the ElevenLabs mp3 from this URL. There is no session cookie:
 * the query signature is the authorization, and it expires.
 */
export async function GET(request: Request, context: RouteContext) {
  await connection();
  const { publicKey } = await context.params;
  const limited = rateLimit(`phone-tts:${clientIp(request)}:${publicKey}`, 60, 60_000);
  if (!limited.ok) return new Response("rate_limited", { status: 429 });

  const url = new URL(request.url);
  const exp = Number(url.searchParams.get("exp"));
  const result = await readSignedTtsAudio({
    publicKey,
    nonce: url.searchParams.get("nonce") ?? "",
    exp,
    sig: url.searchParams.get("sig") ?? "",
  });
  if (!result.ok) {
    return new Response(result.status === 401 ? "unauthorized" : "not_found", { status: result.status });
  }
  return new Response(new Uint8Array(result.audio), {
    status: 200,
    headers: {
      "content-type": "audio/mpeg",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
