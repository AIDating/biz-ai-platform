import { connection, NextResponse } from "next/server";
import { getDictionary } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { connectionCopy } from "@/lib/channels/connection-messages";
import { runChannelConnectionTest } from "@/lib/channels/connection-run";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { tenantHasPremiumServices } from "@/lib/plan-access";

type RouteContext = { params: Promise<{ channel: string }> };

/**
 * Dashboard connection test for WhatsApp Cloud API or Twilio / ElevenLabs.
 * Same audience as the settings pages: a signed-in owner on Premium Services.
 * Secrets stay on the server; the JSON body is a short human-readable result.
 */
export async function POST(request: Request, context: RouteContext) {
  await connection();
  const { channel } = await context.params;
  const limited = rateLimit(`channel-test:${clientIp(request)}:${channel}`, 12, 60_000);
  const dict = await getDictionary();
  const copy = connectionCopy(dict);
  if (!limited.ok) {
    return NextResponse.json(
      { ok: false, code: "rate_limited", message: copy.access.rateLimited },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const user = await getCurrentUser();
  const premium = user?.tenantId ? await tenantHasPremiumServices(user.tenantId) : false;
  const result = await runChannelConnectionTest({
    user: user ? { id: user.id, tenantId: user.tenantId } : null,
    premium,
    channel,
    body,
    copy,
  });
  return NextResponse.json(result.body, { status: result.status });
}
