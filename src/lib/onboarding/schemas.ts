import { z } from "zod";
import { PLAN_IDS } from "@/lib/billing";
import { SERVICE_CURRENCIES } from "@/lib/fx";
import { isMarketingPlatform } from "@/lib/marketing-platforms";
import { isAcceptedSlotMinutes, TIMEZONES, TONE_KEYS } from "@/lib/services";
import { MAX_APPOINTMENT_MINUTES, MIN_APPOINTMENT_MINUTES } from "@/lib/stay";
import { isStepSkipped } from "@/lib/onboarding/skips";
import type { FieldErrors, OnboardingData, OnboardingSkips, OnboardingStepId } from "@/lib/onboarding/types";

const ERROR_CODES = new Set([
  "required",
  "too_short",
  "too_long",
  "invalid_plan",
  "invalid_email",
  "invalid_url",
  "invalid_phone",
  "catalog_empty",
  "catalog_name",
  "catalog_price",
  "catalog_duration",
  "catalog_duration_range",
  "hours_order",
  "hours_empty",
  "terms",
  "platforms",
  "website_choice",
  "interest",
]);

function issueCode(message: string): string {
  return ERROR_CODES.has(message) ? message : "required";
}

export function zodFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "_";
    if (!errors[key]) errors[key] = issueCode(issue.message);
  }
  return errors;
}

function phoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const planSchema = z.object({
  planId: z.enum(PLAN_IDS, { error: "invalid_plan" }),
});

const businessSchema = z.object({
  businessName: z.string().trim().min(2, { error: "too_short" }).max(80, { error: "too_long" }),
  description: z.string().trim().min(10, { error: "too_short" }).max(2000, { error: "too_long" }),
  phone: z
    .string()
    .trim()
    .max(40, { error: "too_long" })
    .refine((value) => value === "" || phoneDigits(value).length >= 8, { error: "invalid_phone" }),
  city: z.string().trim().max(80, { error: "too_long" }),
  timezone: z.enum(TIMEZONES, { error: "required" }),
});

const catalogItemSchema = z.object({
  name: z.string().trim().max(80),
  durationMin: z
    .number()
    .int()
    .min(MIN_APPOINTMENT_MINUTES, { error: "catalog_duration_range" })
    .max(MAX_APPOINTMENT_MINUTES, { error: "catalog_duration_range" })
    .nullable(),
  price: z.number().min(0).max(1_000_000).nullable(),
  currency: z.enum(SERVICE_CURRENCIES),
  note: z.string().trim().max(160, { error: "too_long" }),
});

function catalogSchema(planId: OnboardingData["plan"]["planId"]) {
  return z
    .object({
      items: z.array(catalogItemSchema).min(1, { error: "catalog_empty" }).max(30, { error: "too_long" }),
    })
    .superRefine((value, ctx) => {
      const filled = value.items.filter((item) => item.name.trim() || item.price != null || item.durationMin != null);
      if (filled.length === 0) {
        ctx.addIssue({ code: "custom", message: "catalog_empty", path: ["items"] });
        return;
      }
      value.items.forEach((item, index) => {
        const touched = item.name.trim() || item.price != null || item.durationMin != null || item.note.trim();
        if (!touched) return;
        if (!item.name.trim()) {
          ctx.addIssue({ code: "custom", message: "catalog_name", path: ["items", index, "name"] });
        }
        if (item.price == null) {
          ctx.addIssue({ code: "custom", message: "catalog_price", path: ["items", index, "price"] });
        }
        if (planId === "premium" && item.durationMin == null) {
          ctx.addIssue({ code: "custom", message: "catalog_duration", path: ["items", index, "durationMin"] });
        }
      });
    });
}

const agentSchema = z.object({
  greeting: z.string().trim().min(2, { error: "too_short" }).max(300, { error: "too_long" }),
  tone: z.enum(TONE_KEYS, { error: "required" }),
  customInstructions: z.string().max(4000, { error: "too_long" }),
  slotMinutes: z.number({ error: "required" }).refine((value) => isAcceptedSlotMinutes(value), {
    error: "required",
  }),
  enabled: z.boolean(),
});

const openingSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  enabled: z.boolean(),
  startMin: z.number().int().min(0).max(24 * 60),
  endMin: z.number().int().min(0).max(24 * 60),
});

const hoursSchema = z
  .object({
    openings: z.array(openingSchema).length(7, { error: "hours_empty" }),
  })
  .superRefine((value, ctx) => {
    let anyOpen = false;
    value.openings.forEach((opening, index) => {
      if (!opening.enabled) return;
      anyOpen = true;
      if (opening.endMin <= opening.startMin) {
        ctx.addIssue({ code: "custom", message: "hours_order", path: ["openings", index, "endMin"] });
      }
    });
    if (!anyOpen) ctx.addIssue({ code: "custom", message: "hours_empty", path: ["openings"] });
  });

const marketingSchema = z
  .object({
    choice: z.enum(["now", "later"], { error: "platforms" }),
    platforms: z.array(z.string()).max(5),
  })
  .superRefine((value, ctx) => {
    const platforms = value.platforms.filter(isMarketingPlatform);
    if (platforms.length !== value.platforms.length) {
      ctx.addIssue({ code: "custom", message: "platforms", path: ["platforms"] });
    }
    if (value.choice === "now" && platforms.length === 0) {
      ctx.addIssue({ code: "custom", message: "platforms", path: ["platforms"] });
    }
  });

const websiteSchema = z
  .object({
    hasWebsite: z.boolean({ error: "website_choice" }),
    websiteUrl: z.string().trim().max(300, { error: "too_long" }),
    placement: z.enum(["footer", "header", "later"]),
  })
  .superRefine((value, ctx) => {
    if (!value.hasWebsite) return;
    if (!isHttpUrl(value.websiteUrl)) {
      ctx.addIssue({ code: "custom", message: "invalid_url", path: ["websiteUrl"] });
    }
  });

const whatsappSchema = z
  .object({
    interested: z.boolean({ error: "interest" }),
    displayName: z.string().trim().max(80, { error: "too_long" }),
    language: z.enum(["ro", "en"]),
  })
  .superRefine((value, ctx) => {
    if (value.interested && value.displayName.trim().length < 2) {
      ctx.addIssue({ code: "custom", message: "too_short", path: ["displayName"] });
    }
  });

const phoneSchema = z
  .object({
    interested: z.boolean({ error: "interest" }),
    forwardNumber: z.string().trim().max(40, { error: "too_long" }),
    voice: z.enum(["feminine", "masculine"]),
  })
  .superRefine((value, ctx) => {
    if (value.interested && phoneDigits(value.forwardNumber).length < 8) {
      ctx.addIssue({ code: "custom", message: "invalid_phone", path: ["forwardNumber"] });
    }
  });

const checkoutSchema = z.object({
  billingName: z.string().trim().min(2, { error: "too_short" }).max(80, { error: "too_long" }),
  billingEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(120, { error: "too_long" })
    .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), { error: "invalid_email" }),
  acceptTerms: z.literal(true, { error: "terms" }),
});

export type StepValidation =
  | { ok: true }
  | { ok: false; errors: FieldErrors };

function parseSection(schema: z.ZodType, value: unknown): StepValidation {
  const parsed = schema.safeParse(value);
  if (parsed.success) return { ok: true };
  return { ok: false, errors: zodFieldErrors(parsed.error) };
}

export function validateStep(stepId: OnboardingStepId, data: OnboardingData): StepValidation {
  switch (stepId) {
    case "plan":
      return parseSection(planSchema, data.plan);
    case "business":
      return parseSection(businessSchema, data.business);
    case "catalog":
      return parseSection(catalogSchema(data.plan.planId), data.catalog);
    case "agent":
      return parseSection(agentSchema, data.agent);
    case "hours":
      return parseSection(hoursSchema, data.hours);
    case "marketing":
      return parseSection(marketingSchema, data.marketing);
    case "website":
      return parseSection(websiteSchema, data.website);
    case "whatsapp":
      return parseSection(whatsappSchema, data.whatsapp);
    case "phone":
      return parseSection(phoneSchema, data.phone);
    case "checkout":
      return parseSection(checkoutSchema, data.checkout);
  }
}

export function validateAll(
  data: OnboardingData,
  skips?: OnboardingSkips,
): StepValidation & { stepId?: OnboardingStepId } {
  for (const stepId of [
    "plan",
    "business",
    "catalog",
    "agent",
    "hours",
    "marketing",
    "website",
    "whatsapp",
    "phone",
    "checkout",
  ] as const) {
    if (skips && isStepSkipped(skips, stepId)) continue;
    const result = validateStep(stepId, data);
    if (!result.ok) return { ...result, stepId };
  }
  return { ok: true };
}
