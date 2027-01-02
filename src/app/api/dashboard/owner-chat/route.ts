import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { loadOwnerChat, sendOwnerChatMessage } from "@/lib/owner-chat";
import { captureException } from "@/lib/monitoring/capture";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const user = await requireUser();
  const limited = rateLimit(`owner-chat-get:${user.id}:${clientIp(request)}`, 60, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  try {
    const data = await loadOwnerChat(user.tenantId, user.id);
    return NextResponse.json(data);
  } catch (error) {
    await captureException(error, { area: "owner-chat" });
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const user = await requireUser();
  const limited = rateLimit(`owner-chat-post:${user.id}:${clientIp(request)}`, 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const message = String((body as { message?: unknown })?.message ?? "").trim();
  const locale = (body as { locale?: unknown })?.locale === "en" ? "en" : "ro";
  if (!message) return NextResponse.json({ error: "invalid" }, { status: 400 });

  try {
    const result = await sendOwnerChatMessage({
      tenantId: user.tenantId,
      userId: user.id,
      text: message,
      locale,
    });

    if (result.mutated) {
      revalidatePath("/dashboard", "layout");
    }

    if (process.env.NODE_ENV !== "production") {
      console.info("owner-chat turn", result.timing);
    }

    return NextResponse.json(result);
  } catch (error) {
    await captureException(error, { area: "owner-chat" });
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
