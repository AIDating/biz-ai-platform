import { NextResponse } from "next/server";
import {
  canSelfDeleteAccount,
  deleteOwnerAccount,
  isProtectedDemoAccount,
  MAX_ACCOUNT_DELETE_PASSWORD_LENGTH,
} from "@/lib/account-deletion";
import { destroySession, getCurrentUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (isProtectedDemoAccount(user.email)) {
    return NextResponse.json({ error: "demo_account_protected" }, { status: 403 });
  }
  if (!canSelfDeleteAccount(user)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const ip = clientIp(request);
  const userLimited = rateLimit(`account-delete:${user.id}`, 8, 60_000);
  const ipLimited = rateLimit(`account-delete:${user.id}:${ip}`, 8, 60_000);
  if (!userLimited.ok || !ipLimited.ok) {
    const retryAfterSec = Math.max(userLimited.retryAfterSec, ipLimited.retryAfterSec);
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const password = (body as { password?: unknown })?.password;
  const confirm = (body as { confirm?: unknown })?.confirm;
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > MAX_ACCOUNT_DELETE_PASSWORD_LENGTH ||
    confirm !== true
  ) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const result = await deleteOwnerAccount({
    userId: user.id,
    tenantId: user.tenantId,
    password,
    confirm,
  });

  if (!result.ok) {
    if (result.code === "invalid_password") {
      return NextResponse.json({ error: "invalid_password" }, { status: 403 });
    }
    if (result.code === "demo_account_protected") {
      return NextResponse.json({ error: "demo_account_protected" }, { status: 403 });
    }
    if (result.code === "forbidden") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    if (result.code === "billing_cancel_failed") {
      return NextResponse.json({ error: "billing_cancel_failed" }, { status: 409 });
    }
    if (result.code === "invalid") {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    return NextResponse.json({ error: "delete_failed" }, { status: 500 });
  }

  await destroySession();
  return NextResponse.json({ ok: true });
}
