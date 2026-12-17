import { NextResponse } from "next/server";
import { readChannelSecrets } from "@/lib/channels/store";
import { handleWhatsAppWebhook, verifyWhatsAppChallenge } from "@/lib/channels/whatsapp";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { findTenantByPublicKey } from "@/lib/tenants";

type RouteContext = { params: Promise<{ publicKey: string }> };

/** Meta's verification handshake: echo hub.challenge when the verify token matches. */
export async function GET(request: Request, context: RouteContext) {
  const { publicKey } = await context.params;
  const tenant = await findTenantByPublicKey(publicKey);
  if (!tenant) return new NextResponse("not_found", { status: 404 });

  const config = await readChannelSecrets(tenant.id, "whatsapp");
  const challenge = verifyWhatsAppChallenge(new URL(request.url).searchParams, config.secrets.verifyToken ?? "");
  if (!challenge) return new NextResponse("forbidden", { status: 403 });
  return new NextResponse(challenge, { status: 200, headers: { "content-type": "text/plain" } });
}

export async function POST(request: Request, context: RouteContext) {
  const { publicKey } = await context.params;
  const limited = rateLimit(`whatsapp-webhook:${clientIp(request)}:${publicKey}`, 120, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const rawBody = await request.text();
  const result = await handleWhatsAppWebhook({
    publicKey,
    rawBody,
    signature: request.headers.get("x-hub-signature-256"),
  });
  return NextResponse.json(result.body, { status: result.status });
}
