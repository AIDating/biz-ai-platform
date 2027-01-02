import { connection, NextResponse } from "next/server";
import { cronRequestAuthorized } from "@/lib/cron-auth";
import { basePrisma } from "@/lib/db";
import {
  prismaAppointmentRetentionStore,
  purgeExpiredAppointments,
} from "@/lib/appointment-retention";

/**
 * Daily Vercel Cron target. `connection()` keeps the handler on the request
 * path under cacheComponents, so a build cannot prerender a purge response.
 * Do not set `runtime` here: cacheComponents rejects route segment runtime config.
 */
export async function GET(request: Request) {
  await connection();

  if (!cronRequestAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await purgeExpiredAppointments({
    store: prismaAppointmentRetentionStore(basePrisma),
  });

  return NextResponse.json({
    deleted: result.deleted,
    batches: result.batches,
    cutoff: result.cutoff.toISOString(),
    truncated: result.truncated,
  });
}
