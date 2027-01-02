import { connection, NextResponse } from "next/server";
import { checkHealth } from "@/lib/health";

export async function GET() {
  await connection();
  const result = await checkHealth();
  return NextResponse.json(
    { status: result.status, db: result.db },
    {
      status: result.ok ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
