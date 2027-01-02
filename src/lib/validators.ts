import {
  APPOINTMENT_PAYMENT_STATUSES,
  APPOINTMENT_STATUSES,
  isAcceptedBufferMinutes,
  MAX_BUFFER_MINUTES,
  MIN_BUFFER_MINUTES,
} from "@/lib/appointments";
import { BUSINESS_TYPES } from "@/lib/billing";
import { z } from "zod";
import { SERVICE_CURRENCIES } from "@/lib/fx";
import { normalizeWorkerRole } from "@/lib/booking-plan";
import { isAcceptedSlotMinutes, TIMEZONES, TONE_KEYS } from "@/lib/services";
import { MAX_APPOINTMENT_MINUTES, MAX_STAY_DAYS, MIN_APPOINTMENT_MINUTES } from "@/lib/stay";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "email");

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(120)
    .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "email"),
  password: z.string().min(8).max(200),
  businessName: z.string().trim().min(2).max(80),
  /// products → RedLine Business Store, services → RedLine Premium Services.
  businessType: z.enum(BUSINESS_TYPES),
  acceptLegal: z.literal(true),
});

export const adminSubscriptionSchema = z.object({
  tenantId: z.string().trim().min(1).max(80),
  status: z.enum(["active", "trial", "suspended"]),
  plan: z.enum(["business", "premium"]),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(120),
  password: z.string().min(1).max(200),
});

export const chatBodySchema = z.object({
  visitorKey: z.string().regex(/^[A-Za-z0-9_-]{8,80}$/),
  message: z.string().max(2000).optional().default(""),
  slotStartsAt: z.string().max(40).optional().nullable(),
  durationMinutes: z.number().int().min(MIN_APPOINTMENT_MINUTES).max(MAX_APPOINTMENT_MINUTES).optional(),
  stayDays: z.number().int().min(1).max(MAX_STAY_DAYS).optional(),
  workerId: z.string().trim().max(40).optional().default(""),
  day: z.string().trim().max(10).optional().default(""),
  locale: z.enum(["ro", "en"]).optional(),
  contact: z
    .object({
      name: z.string().max(80).optional(),
      phone: z.string().max(40).optional(),
      email: z.string().max(120).optional(),
      service: z.string().max(80).optional(),
    })
    .optional(),
});

export const agentFormSchema = z.object({
  businessName: z.string().trim().min(2).max(80),
  description: z.string().max(2000),
  greeting: z.string().max(300),
  tone: z.enum(TONE_KEYS),
  customInstructions: z.string().max(4000),
  slotMinutes: z.coerce.number().refine((value) => isAcceptedSlotMinutes(value)),
  timezone: z.enum(TIMEZONES),
  enabled: z.boolean(),
  services: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        durationMin: z.number().int().min(MIN_APPOINTMENT_MINUTES).max(MAX_APPOINTMENT_MINUTES).nullable(),
        bufferMin: z.number().int().min(MIN_BUFFER_MINUTES).max(MAX_BUFFER_MINUTES).nullable().optional(),
        price: z.number().min(0).max(1_000_000).nullable(),
        currency: z.enum(SERVICE_CURRENCIES),
        note: z.string().trim().max(160),
      }),
    )
    .max(30),
  openings: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        enabled: z.boolean(),
        startMin: z.number().int().min(0).max(24 * 60),
        endMin: z.number().int().min(0).max(24 * 60),
      }),
    )
    .length(7),
});

export const appointmentSchema = z.object({
  clientName: z.string().trim().min(2).max(80),
  clientPhone: z.string().trim().max(40).default(""),
  clientEmail: email.default(""),
  service: z.string().trim().max(80).default(""),
  notes: z.string().trim().max(500).default(""),
  workerId: z.string().trim().max(40).default(""),
  startsAt: z.string().min(10).max(40),
});

export const appointmentStatusSchema = z.object({
  id: z.string().trim().min(1).max(40),
  status: z.enum(APPOINTMENT_STATUSES),
});

export const appointmentPaymentStatusSchema = z.object({
  id: z.string().trim().min(1).max(40),
  paymentStatus: z.enum(APPOINTMENT_PAYMENT_STATUSES),
});

export const leadStatusSchema = z.object({
  id: z.string().min(1).max(40),
  status: z.enum(["new", "handled"]),
});

/** Worker settings form: name, a predefined or custom role, and the seven weekday rows. */
export const workerSchema = z
  .object({
    id: z.string().trim().max(40).optional(),
    customName: z.string().trim().max(60).default(""),
    role: z.string().max(200),
    customRole: z.string().max(200).optional().default(""),
    hours: z
      .array(
        z.object({
          dayOfWeek: z.number().int().min(0).max(6),
          enabled: z.boolean(),
          startMin: z.number().int().min(0).max(24 * 60),
          endMin: z.number().int().min(0).max(24 * 60),
        }),
      )
      .length(7)
      .refine((hours) => new Set(hours.map((hour) => hour.dayOfWeek)).size === 7, "seven distinct days")
      .refine(
        (hours) => hours.every((hour) => !hour.enabled || hour.endMin > hour.startMin),
        "end after start",
      ),
  })
  .superRefine((value, ctx) => {
    if (normalizeWorkerRole(value.role, value.customRole) == null) {
      ctx.addIssue({ code: "custom", message: "invalid role", path: ["role"] });
    }
  });

export const slotPresetSchema = z.object({
  slotMinutes: z.coerce.number().refine((value) => isAcceptedSlotMinutes(value)),
  defaultBufferMinutes: z.coerce
    .number()
    .refine((value) => isAcceptedBufferMinutes(value))
    .optional(),
});

/** WhatsApp Cloud API credentials. Empty secrets keep the stored value. */
export const whatsAppChannelSchema = z.object({
  wabaId: z.string().trim().max(60).default(""),
  phoneNumberId: z.string().trim().max(60).default(""),
  displayPhoneNumber: z.string().trim().max(40).default(""),
  accessToken: z.string().trim().max(1000).default(""),
  appSecret: z.string().trim().max(200).default(""),
  verifyToken: z.string().trim().max(200).default(""),
  enabled: z.boolean(),
});

/** Twilio-compatible voice credentials. ElevenLabs voice is optional. */
export const phoneChannelSchema = z.object({
  accountSid: z.string().trim().max(80).default(""),
  phoneNumber: z.string().trim().max(40).default(""),
  authToken: z.string().trim().max(200).default(""),
  elevenLabsApiKey: z.string().trim().max(400).default(""),
  elevenLabsVoiceId: z.string().trim().max(80).default(""),
  clearElevenLabsApiKey: z.boolean(),
  enabled: z.boolean(),
});

export const assignWorkerSchema = z.object({
  appointmentId: z.string().trim().min(1).max(40),
  workerId: z.string().trim().max(40).default(""),
});

export function hasReachableContact(phone: string, email: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
