import { NextResponse } from "next/server";
import { captureException } from "@/lib/monitoring/capture";
import { scanAndDispatchReminders } from "@/lib/notifications/reminders";

function cronSecret(): string {
  return process.env.CRON_SECRET ?? "";
}

function authorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  return header === `Bearer ${secret}`;
}

async function run(request: Request) {
  const secret = cronSecret();
  if (!secret) {
    return NextResponse.json({ error: "cron_not_configured" }, { status: 503 });
  }
  if (!authorized(request, secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const summary = await scanAndDispatchReminders();
    return NextResponse.json(summary);
  } catch (error) {
    await captureException(error, { area: "cron-reminders" });
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
