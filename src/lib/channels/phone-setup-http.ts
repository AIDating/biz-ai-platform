import { connection, NextResponse } from "next/server";
import { getDictionary } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { requestBaseUrl } from "@/lib/base-url";
import { phoneSetupCopy } from "@/lib/channels/phone-setup-messages";
import type { PhoneSetupUser } from "@/lib/channels/phone-setup-run";
import { tenantHasPremiumServices } from "@/lib/plan-access";
import { clientIp } from "@/lib/rate-limit";

/**
 * Shared door for the Phone AI setup actions.
 * The webhook origin is requestBaseUrl(), the same helper the dashboard uses
 * to show the URL. Nothing in the JSON body can replace it.
 */
export async function phoneSetupContext(request: Request) {
  await connection();
  const dict = await getDictionary();
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const current = await getCurrentUser();
  const user: PhoneSetupUser = current?.tenantId
    ? { id: current.id, tenantId: current.tenantId, publicKey: current.publicKey }
    : null;
  const premium = user ? await tenantHasPremiumServices(user.tenantId) : false;
  return {
    copy: phoneSetupCopy(dict),
    body,
    user,
    premium,
    origin: await requestBaseUrl(),
    clientKey: clientIp(request),
  };
}

export function phoneSetupJson(result: { status: number; retryAfterSec?: number; body: unknown }) {
  const headers = result.status === 429 ? { "retry-after": String(result.retryAfterSec ?? 1) } : undefined;
  return NextResponse.json(result.body, { status: result.status, headers });
}
