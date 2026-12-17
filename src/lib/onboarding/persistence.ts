import { isMarketingPlatform, type MarketingPlatform } from "@/lib/marketing-platforms";
import { isAcceptedSlotMinutes, TIMEZONES, TONE_KEYS, type ToneKey } from "@/lib/services";
import { MAX_APPOINTMENT_MINUTES } from "@/lib/stay";
import { catalogItemId, defaultOnboardingData, defaultOpenings } from "@/lib/onboarding/defaults";
import { emptyOnboardingSkips, normalizeOnboardingSkips } from "@/lib/onboarding/skips";
import {
  isOnboardingStepId,
  laterStep,
  type CatalogDraftItem,
  type OnboardingData,
  type OnboardingSkips,
  type OnboardingStatus,
  type OnboardingStepId,
  type OpeningDraft,
} from "@/lib/onboarding/types";

export const ONBOARDING_STORAGE_KEY = "redline.onboarding.v1";
export const ONBOARDING_VERSION = 1 as const;

const TENANT_ID = /^[A-Za-z0-9_-]{1,80}$/;

export type PersistedOnboarding = {
  version: typeof ONBOARDING_VERSION;
  /** Account that owns this draft. A draft without this id is never resumed. */
  tenantId: string;
  /** Last revision the client believes is saved. The server accepts only an exact match. */
  revision: number;
  sessionKey: string;
  correlationId: string;
  stepId: OnboardingStepId;
  furthestId: OnboardingStepId;
  status: OnboardingStatus;
  data: OnboardingData;
  /** Which steps were skipped, and when skip-all was used. Lives in the draft JSON. */
  skips: OnboardingSkips;
  updatedAt: string;
};

export type DraftWriteDecision =
  | { accept: false; reason: "stale"; revision: number }
  | { accept: true; revision: number };

/** Browser key for one business. The unsuffixed key is never read. */
export function storageKeyForTenant(tenantId: string): string {
  if (!TENANT_ID.test(tenantId)) return "";
  return `${ONBOARDING_STORAGE_KEY}.${tenantId}`;
}

export function draftBelongsTo(progress: PersistedOnboarding, tenantId: string): boolean {
  return TENANT_ID.test(tenantId) && progress.tenantId === tenantId;
}

/**
 * Accept a write only when it is based on the revision currently stored.
 * A missing row accepts revision 0 and becomes 1. Any other mismatch is stale,
 * including an older snapshot that would otherwise clobber ready_for_checkout.
 */
export function decideDraftWrite(input: {
  storedRevision: number | null;
  incomingRevision: number;
}): DraftWriteDecision {
  const stored = input.storedRevision;
  const incoming = input.incomingRevision;
  if (!Number.isInteger(incoming) || incoming < 0) {
    return { accept: false, reason: "stale", revision: stored ?? 0 };
  }
  if (stored == null) {
    if (incoming !== 0) return { accept: false, reason: "stale", revision: 0 };
    return { accept: true, revision: 1 };
  }
  if (!Number.isInteger(stored) || incoming !== stored) {
    return { accept: false, reason: "stale", revision: stored };
  }
  return { accept: true, revision: stored + 1 };
}

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const SESSION_KEY = /^ob_[A-Za-z0-9]{16,80}$/;
const CORRELATION_KEY = /^cor_[A-Za-z0-9]{16,80}$/;

export function createSessionKey(random: () => string = randomId): string {
  return `ob_${random()}`;
}

export function createCorrelationId(random: () => string = randomId): string {
  return `cor_${random()}`;
}

export function createRequestId(random: () => string = randomId): string {
  return `req_${random()}`;
}

function randomId() {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID().replace(/-/g, "");
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`.slice(0, 32);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  return value.slice(0, max);
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asNullableBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function asNullableNumber(value: unknown, min: number, max: number): number | null {
  if (value == null || value === "") return null;
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < min || numeric > max) return null;
  return numeric;
}

function normalizeItem(value: unknown): CatalogDraftItem | null {
  const record = asRecord(value);
  if (!record) return null;
  const currency = record.currency === "GBP" ? "GBP" : "RON";
  return {
    id: catalogItemId(record.id),
    name: asString(record.name, 80),
    // 0 is the in-progress "invalid duration" sentinel. 1–9 are older saved drafts.
    durationMin: asNullableNumber(record.durationMin, 0, MAX_APPOINTMENT_MINUTES),
    price: asNullableNumber(record.price, 0, 1_000_000),
    currency,
    note: asString(record.note, 160),
  };
}

function normalizeOpenings(value: unknown): OpeningDraft[] {
  if (!Array.isArray(value) || value.length !== 7) return defaultOpenings();
  const openings = value.map((item, index) => {
    const record = asRecord(item);
    if (!record) return null;
    const startMin = asNullableNumber(record.startMin, 0, 24 * 60);
    const endMin = asNullableNumber(record.endMin, 0, 24 * 60);
    return {
      dayOfWeek: index,
      enabled: asBoolean(record.enabled, false),
      startMin: startMin ?? 9 * 60,
      endMin: endMin ?? 17 * 60,
    };
  });
  if (openings.some((item) => item == null)) return defaultOpenings();
  return openings as OpeningDraft[];
}

export function normalizeOnboardingData(value: unknown): OnboardingData {
  const base = defaultOnboardingData();
  const record = asRecord(value);
  if (!record) return base;
  const plan = asRecord(record.plan);
  const business = asRecord(record.business);
  const catalog = asRecord(record.catalog);
  const agent = asRecord(record.agent);
  const hours = asRecord(record.hours);
  const marketing = asRecord(record.marketing);
  const website = asRecord(record.website);
  const whatsapp = asRecord(record.whatsapp);
  const phone = asRecord(record.phone);
  const checkout = asRecord(record.checkout);

  const planId = plan?.planId === "premium" || plan?.planId === "business" ? plan.planId : "";
  const tone = agent && (TONE_KEYS as readonly string[]).includes(String(agent.tone)) ? (agent.tone as ToneKey) : base.agent.tone;
  const timezone =
    business && (TIMEZONES as readonly string[]).includes(String(business.timezone))
      ? String(business.timezone)
      : base.business.timezone;
  const slotRaw = agent ? Number(agent.slotMinutes) : base.agent.slotMinutes;
  const slotMinutes = isAcceptedSlotMinutes(slotRaw) ? slotRaw : base.agent.slotMinutes;
  const items = Array.isArray(catalog?.items) ? catalog.items.map(normalizeItem).filter((item) => item != null).slice(0, 30) : [];
  const platforms = Array.isArray(marketing?.platforms)
    ? marketing.platforms.filter((item): item is MarketingPlatform => typeof item === "string" && isMarketingPlatform(item))
    : [];
  const choice = marketing?.choice === "now" || marketing?.choice === "later" ? marketing.choice : "";
  const placement =
    website?.placement === "header" || website?.placement === "later" || website?.placement === "footer"
      ? website.placement
      : "footer";
  const language = whatsapp?.language === "en" ? "en" : "ro";
  const voice = phone?.voice === "masculine" ? "masculine" : "feminine";

  return {
    plan: { planId },
    business: {
      businessName: asString(business?.businessName, 80),
      description: asString(business?.description, 2000),
      phone: asString(business?.phone, 40),
      city: asString(business?.city, 80),
      timezone,
    },
    catalog: { items: items.length > 0 ? items : base.catalog.items },
    agent: {
      greeting: asString(agent?.greeting, 300),
      tone,
      customInstructions: asString(agent?.customInstructions, 4000),
      slotMinutes,
      enabled: agent ? asBoolean(agent.enabled, true) : true,
    },
    hours: { openings: normalizeOpenings(hours?.openings) },
    marketing: { choice, platforms },
    website: {
      hasWebsite: asNullableBoolean(website?.hasWebsite),
      websiteUrl: asString(website?.websiteUrl, 300),
      placement,
    },
    whatsapp: {
      interested: asNullableBoolean(whatsapp?.interested),
      displayName: asString(whatsapp?.displayName, 80),
      language,
    },
    phone: {
      interested: asNullableBoolean(phone?.interested),
      forwardNumber: asString(phone?.forwardNumber, 40),
      voice,
    },
    checkout: {
      billingName: asString(checkout?.billingName, 80),
      billingEmail: asString(checkout?.billingEmail, 120).toLowerCase(),
      acceptTerms: checkout?.acceptTerms === true,
    },
  };
}

/** Draft JSON keeps section fields and the skip record together. Older rows have no skips. */
export function draftDataJson(progress: Pick<PersistedOnboarding, "data" | "skips">): string {
  return JSON.stringify({ ...progress.data, skips: normalizeOnboardingSkips(progress.skips) });
}

function skipsFromDraft(record: Record<string, unknown>): OnboardingSkips {
  if (record.skips !== undefined) return normalizeOnboardingSkips(record.skips);
  const data = asRecord(record.data);
  if (data?.skips !== undefined) return normalizeOnboardingSkips(data.skips);
  return emptyOnboardingSkips();
}

export function parsePersisted(raw: unknown): PersistedOnboarding | null {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  const record = asRecord(value);
  if (!record || record.version !== ONBOARDING_VERSION) return null;
  if (typeof record.stepId !== "string" || !isOnboardingStepId(record.stepId)) return null;
  if (typeof record.updatedAt !== "string" || Number.isNaN(Date.parse(record.updatedAt))) return null;
  const furthestId =
    typeof record.furthestId === "string" && isOnboardingStepId(record.furthestId)
      ? laterStep(record.stepId, record.furthestId)
      : record.stepId;
  if (typeof record.tenantId !== "string" || !TENANT_ID.test(record.tenantId)) return null;
  if (typeof record.revision !== "number" || !Number.isInteger(record.revision) || record.revision < 0) return null;
  const sessionKey = typeof record.sessionKey === "string" && SESSION_KEY.test(record.sessionKey) ? record.sessionKey : "";
  const correlationId =
    typeof record.correlationId === "string" && CORRELATION_KEY.test(record.correlationId) ? record.correlationId : "";
  return {
    version: ONBOARDING_VERSION,
    tenantId: record.tenantId,
    revision: record.revision,
    sessionKey,
    correlationId,
    stepId: record.stepId,
    furthestId,
    status: record.status === "ready_for_checkout" ? "ready_for_checkout" : "draft",
    data: normalizeOnboardingData(record.data),
    skips: skipsFromDraft(record),
    updatedAt: record.updatedAt,
  };
}

export function readStoredProgress(
  store: Pick<KeyValueStore, "getItem">,
  tenantId: string,
): PersistedOnboarding | null {
  const key = storageKeyForTenant(tenantId);
  if (!key) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    const parsed = parsePersisted(raw);
    if (!parsed || !draftBelongsTo(parsed, tenantId)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredProgress(store: Pick<KeyValueStore, "setItem">, progress: PersistedOnboarding): void {
  const key = storageKeyForTenant(progress.tenantId);
  if (!key || !draftBelongsTo(progress, progress.tenantId)) return;
  store.setItem(key, JSON.stringify(progress));
}

/**
 * Server progress wins on a tie. A newer local copy wins only when it belongs to
 * the same business and is based on the same saved revision.
 */
export function chooseResume(
  server: PersistedOnboarding | null,
  local: PersistedOnboarding | null,
  tenantId: string,
): PersistedOnboarding | null {
  const ownServer = server && draftBelongsTo(server, tenantId) ? server : null;
  const ownLocal = local && draftBelongsTo(local, tenantId) ? local : null;
  if (!ownServer) return ownLocal;
  if (!ownLocal) return ownServer;
  if (ownLocal.revision !== ownServer.revision) return ownServer;
  const serverTime = Date.parse(ownServer.updatedAt);
  const localTime = Date.parse(ownLocal.updatedAt);
  if (!Number.isFinite(localTime)) return ownServer;
  if (!Number.isFinite(serverTime)) return ownLocal;
  return localTime > serverTime ? ownLocal : ownServer;
}
