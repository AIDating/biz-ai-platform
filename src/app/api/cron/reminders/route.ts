import { NextResponse } from "next/server";
import { scanAndDispatchReminders } from "@/lib/notifications/reminders";
import { scanAndDispatchTrialEmails } from "@/lib/notifications/trial-emails";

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
  const summary = await scanAndDispatchReminders();
  const trials = await scanAndDispatchTrialEmails();
  return NextResponse.json({ ...summary, trials });
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
