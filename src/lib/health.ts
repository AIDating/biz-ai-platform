import { basePrisma } from "@/lib/db";

export type HealthResult = {
  ok: boolean;
  status: "ok" | "error";
  db: "ok" | "unavailable";
};

/** Lightweight connectivity check for uptime monitors. Never includes secrets or error text. */
export async function checkHealth(
  query: () => Promise<unknown> = () => basePrisma.$queryRaw`SELECT 1`,
): Promise<HealthResult> {
  try {
    await query();
    return { ok: true, status: "ok", db: "ok" };
  } catch {
    return { ok: false, status: "error", db: "unavailable" };
  }
}
