/** Marketing trial length used when a tenant has no separate trial-end column. */
export const TRIAL_LENGTH_DAYS = 7;
export const TRIAL_ENDING_SOON_DAYS = 2;

export const TRIAL_EMAIL_EVENTS = ["trial_ending", "trial_ended"] as const;
export type TrialEmailEvent = (typeof TRIAL_EMAIL_EVENTS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

export function trialEndsAt(createdAt: Date, lengthDays = TRIAL_LENGTH_DAYS): Date {
  return new Date(createdAt.getTime() + lengthDays * DAY_MS);
}

/**
 * Picks the owner email for a trial tenant.
 * `trial_ending` starts 2 days before the computed end; `trial_ended` starts at the end.
 */
export function trialEmailEventForTenant(input: {
  status: string;
  createdAt: Date;
  now: Date;
  lengthDays?: number;
  endingSoonDays?: number;
}): TrialEmailEvent | null {
  if (input.status !== "trial") return null;
  const ends = trialEndsAt(input.createdAt, input.lengthDays ?? TRIAL_LENGTH_DAYS);
  if (input.now.getTime() >= ends.getTime()) return "trial_ended";
  const soonMs = (input.endingSoonDays ?? TRIAL_ENDING_SOON_DAYS) * DAY_MS;
  if (input.now.getTime() >= ends.getTime() - soonMs) return "trial_ending";
  return null;
}

export function trialEmailDedupeKey(event: TrialEmailEvent, ownerUserId: string): string {
  return `trial:${event}:${ownerUserId}:email`;
}
