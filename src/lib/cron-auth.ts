import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` when that env var is set.
 * A missing secret, a missing header, or any other value is rejected.
 * Both sides are hashed so the comparison does not short-circuit on length.
 */
export function cronRequestAuthorized(
  authorizationHeader: string | null,
  secret: string | undefined,
): boolean {
  if (!secret) return false;
  const actual = createHash("sha256")
    .update(authorizationHeader ?? "")
    .digest();
  const expected = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(actual, expected);
}
