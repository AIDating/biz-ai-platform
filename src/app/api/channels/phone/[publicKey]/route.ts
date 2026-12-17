import { handlePhoneWebhook } from "@/lib/channels/phone";
import { clientIp, rateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ publicKey: string }> };

/**
 * Twilio posts one form-encoded turn per speech result and expects TwiML back.
 * The public key in the path picks the business; the signature proves the call
 * comes from the configured account.
 */
export async function POST(request: Request, context: RouteContext) {
  const { publicKey } = await context.params;
  const limited = rateLimit(`phone-webhook:${clientIp(request)}:${publicKey}`, 120, 60_000);
  if (!limited.ok) {
    return new Response("rate_limited", { status: 429 });
  }

  const rawBody = await request.text();
  const result = await handlePhoneWebhook({
    publicKey,
    url: request.url,
    rawBody,
    signature: request.headers.get("x-twilio-signature"),
  });
  return new Response(result.body, {
    status: result.status,
    headers: { "content-type": result.contentType },
  });
}
