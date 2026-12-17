"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser, destroySession } from "@/lib/auth";
import {
  BookingConflictError,
  bookRequestedSlot,
  bookStay,
  setAppointmentStatus,
  SlotUnavailableError,
} from "@/lib/booking";
import { normalizeWorkerRole } from "@/lib/booking-plan";
import { minutesFieldFromParts } from "@/lib/service-duration";
import { appointmentUpdateMinutes, DAY_MINUTES, endsAtFromMinutes, readStayRequest, stayDayCount } from "@/lib/stay";
import { tenantDb } from "@/lib/tenant-db";
import { basePrisma } from "@/lib/db";
import { fxSettingsForSave } from "@/lib/fx";
import {
  isAcceptedSlotMinutes,
  parseFxSettings,
  serializeServices,
  servicesFromLocaleForm,
  TONE_KEYS,
  TIMEZONES,
} from "@/lib/services";
import { closingTimeToMinutes, timeToMinutes } from "@/lib/time";
import { assignAppointmentWorker, createWorker, deleteWorker, updateWorker } from "@/lib/workers";
import {
  disconnectChannel,
  readChannelSecrets,
  saveChannelConfig,
  setChannelEnabled,
} from "@/lib/channels/store";
import {
  agentFormSchema,
  appointmentSchema,
  assignWorkerSchema,
  hasReachableContact,
  leadStatusSchema,
  phoneChannelSchema,
  slotPresetSchema,
  whatsAppChannelSchema,
  workerSchema,
} from "@/lib/validators";

export type ActionState = { ok: boolean; error: string };

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function setAgentEnabledAction(formData: FormData) {
  const user = await requireUser();
  const enabled = formData.get("enabled") === "1";
  const db = tenantDb(user.tenantId);
  await db.agentProfile.updateMany({ where: {}, data: { enabled } });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/agent");
}

export async function setLeadStatusAction(formData: FormData) {
  const user = await requireUser();
  const parsed = leadStatusSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
  });
  if (!parsed.success) return;
  const db = tenantDb(user.tenantId);
  await db.lead.updateMany({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status },
  });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/clienti");
  revalidatePath("/dashboard/conversatii");
}

export async function saveAgentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const durationAmounts = formData.getAll("serviceDurationAmount").map(String);
  const durationUnits = formData.getAll("serviceDurationUnit").map(String);
  const legacyDurations = formData.getAll("serviceDuration").map(String);
  const durations = durationAmounts.length
    ? durationAmounts.map((amount, index) => minutesFieldFromParts(amount, durationUnits[index] ?? ""))
    : legacyDurations;
  const built = servicesFromLocaleForm({
    locale,
    names: formData.getAll("serviceName").map(String),
    durations,
    prices: formData.getAll("servicePrice").map(String),
    notes: formData.getAll("serviceNote").map(String),
    touched: formData.getAll("servicePriceTouched").map(String),
    isNew: formData.getAll("serviceIsNew").map(String),
    sourcePrices: formData.getAll("serviceSourcePrice").map(String),
    sourceCurrencies: formData.getAll("serviceSourceCurrency").map(String),
  });
  if (!built.ok) {
    return { ok: false, error: built.error === "duration" ? dict.agent.durationRange : dict.agent.invalid };
  }
  const db = tenantDb(user.tenantId);
  const existing = await db.agentProfile.findFirst();
  const submittedMode = formData.get("fxMode");
  const fx = fxSettingsForSave(
    submittedMode == null ? null : String(submittedMode),
    String(formData.get("fxRonPerGbp") ?? ""),
    parseFxSettings(existing?.servicesJson ?? "[]"),
  );
  if (!fx.ok) return { ok: false, error: dict.agent.invalid };
  const services = built.services.map(({ name, durationMin, price, currency, note }) => ({
    name,
    durationMin,
    price,
    currency,
    note,
  }));
  const openDays = new Set(formData.getAll("openDays").map(String));
  const openings = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    dayOfWeek: day,
    enabled: openDays.has(String(day)),
    startMin: timeToMinutes(String(formData.get(`start-${day}`) ?? "")) ?? 9 * 60,
    endMin: closingTimeToMinutes(String(formData.get(`end-${day}`) ?? "")) ?? 17 * 60,
  }));
  const parsed = agentFormSchema.safeParse({
    businessName: formData.get("businessName"),
    description: String(formData.get("description") ?? ""),
    greeting: String(formData.get("greeting") ?? ""),
    tone: formData.get("tone"),
    customInstructions: String(formData.get("customInstructions") ?? ""),
    slotMinutes: formData.get("slotMinutes"),
    timezone: formData.get("timezone"),
    enabled: formData.get("agentEnabled") === "on",
    services,
    openings,
  });
  if (!parsed.success) return { ok: false, error: dict.agent.invalid };
  if (parsed.data.openings.some((day) => day.enabled && day.endMin <= day.startMin)) {
    return { ok: false, error: dict.agent.invalid };
  }
  if (!(TONE_KEYS as readonly string[]).includes(parsed.data.tone)) {
    return { ok: false, error: dict.agent.invalid };
  }
  if (!(isAcceptedSlotMinutes(parsed.data.slotMinutes))) {
    return { ok: false, error: dict.agent.invalid };
  }
  if (!(TIMEZONES as readonly string[]).includes(parsed.data.timezone)) {
    return { ok: false, error: dict.agent.invalid };
  }

  await db.agentProfile.updateMany({
    where: {},
    data: {
      businessName: parsed.data.businessName,
      description: parsed.data.description,
      greeting: parsed.data.greeting,
      tone: parsed.data.tone,
      customInstructions: parsed.data.customInstructions,
      slotMinutes: parsed.data.slotMinutes,
      timezone: parsed.data.timezone,
      enabled: parsed.data.enabled,
      servicesJson: serializeServices(parsed.data.services, fx.settings),
    },
  });
  await db.availabilityRule.deleteMany({ where: {} });
  for (const opening of parsed.data.openings) {
    await db.availabilityRule.create({
      data: { ...opening, tenantId: user.tenantId },
    });
  }
  await basePrisma.tenant.update({
    where: { id: user.tenantId },
    data: { name: parsed.data.businessName },
  });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/agent");
  revalidatePath("/dashboard/programari");
  return { ok: true, error: "" };
}

export async function createAppointmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const parsed = appointmentSchema.safeParse({
    clientName: formData.get("clientName"),
    clientPhone: String(formData.get("clientPhone") ?? ""),
    clientEmail: String(formData.get("clientEmail") ?? ""),
    service: String(formData.get("service") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    startsAt: formData.get("startsAt"),
  });
  if (!parsed.success || !hasReachableContact(parsed.data?.clientPhone ?? "", parsed.data?.clientEmail ?? "")) {
    return { ok: false, error: dict.appointments.missing };
  }
  const startsAt = new Date(parsed.data.startsAt);
  try {
    await bookRequestedSlot(user.tenantId, {
      startsAt,
      endsAt: startsAt,
      durationMinutes: formData.get("durationMinutes"),
      clientName: parsed.data.clientName,
      clientPhone: parsed.data.clientPhone,
      clientEmail: parsed.data.clientEmail,
      service: parsed.data.service,
      notes: parsed.data.notes,
      source: "dashboard",
      allowPast: true,
    });
  } catch (error) {
    if (error instanceof BookingConflictError) return { ok: false, error: dict.appointments.conflict };
    if (error instanceof SlotUnavailableError) return { ok: false, error: dict.appointments.unavailable };
    throw error;
  }
  const db = tenantDb(user.tenantId);
  await db.lead.create({
    data: {
      name: parsed.data.clientName,
      phone: parsed.data.clientPhone,
      email: parsed.data.clientEmail,
      note: parsed.data.notes,
      source: "dashboard",
      status: "new",
      tenantId: user.tenantId,
    },
  });
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/clienti");
  return { ok: true, error: "" };
}

export async function updateAppointmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const id = String(formData.get("id") ?? "");
  const parsed = appointmentSchema.safeParse({
    clientName: formData.get("clientName"),
    clientPhone: String(formData.get("clientPhone") ?? ""),
    clientEmail: String(formData.get("clientEmail") ?? ""),
    service: String(formData.get("service") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    startsAt: formData.get("startsAt") || new Date().toISOString(),
  });
  if (!parsed.success || !hasReachableContact(parsed.data.clientPhone, parsed.data.clientEmail)) {
    return { ok: false, error: dict.appointments.missing };
  }
  const postedText = String(formData.get("durationMinutes") ?? "").trim();
  const postedMinutes = /^\d+$/.test(postedText) ? Number(postedText) : null;
  const request = readStayRequest({ durationMinutes: formData.get("durationMinutes") });
  const db = tenantDb(user.tenantId);
  const existing = await db.appointment.findFirst({ where: { id } });
  const profile = await db.agentProfile.findFirst();
  if (!existing || !profile) return { ok: false, error: dict.appointments.unavailable };
  const preservedDays = stayDayCount(existing.startsAt, existing.endsAt, profile.timezone);
  const existingMinutes =
    preservedDays != null
      ? preservedDays * DAY_MINUTES
      : Math.round((existing.endsAt.getTime() - existing.startsAt.getTime()) / 60_000);
  const decision = appointmentUpdateMinutes({ requested: request, postedMinutes, existingMinutes });
  if (!decision.ok) return { ok: false, error: dict.appointments.unavailable };
  const minutes = decision.minutes;
  const startsAt = new Date(parsed.data.startsAt);
  try {
    const updated = await bookStay(user.tenantId, {
      startsAt,
      endsAt: endsAtFromMinutes(startsAt, minutes, profile.timezone),
      clientName: parsed.data.clientName,
      clientPhone: parsed.data.clientPhone,
      clientEmail: parsed.data.clientEmail,
      service: parsed.data.service,
      notes: parsed.data.notes,
      ignoreAppointmentId: id,
      allowPast: true,
      keepLegacyDuration: decision.keepLegacyDuration,
    });
    if (!updated) return { ok: false, error: dict.appointments.unavailable };
  } catch (error) {
    if (error instanceof BookingConflictError) return { ok: false, error: dict.appointments.conflict };
    if (error instanceof SlotUnavailableError) return { ok: false, error: dict.appointments.unavailable };
    throw error;
  }
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
  return { ok: true, error: "" };
}

export async function appointmentStatusAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const status = formData.get("status");
  if (status !== "cancelled" && status !== "completed" && status !== "booked") return;
  await setAppointmentStatus(user.tenantId, id, status);
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
}

/** The slot length applies to the whole business, so it lives on the agent profile. */
export async function saveSlotPresetAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const parsed = slotPresetSchema.safeParse({ slotMinutes: formData.get("slotMinutes") });
  if (!parsed.success) return { ok: false, error: dict.workers.invalid };
  const db = tenantDb(user.tenantId);
  await db.agentProfile.updateMany({ where: {}, data: { slotMinutes: parsed.data.slotMinutes } });
  revalidatePath("/dashboard/agent");
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
  return { ok: true, error: "" };
}

/** One worker form covers both create and edit; the hidden id decides which. */
export async function saveWorkerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const hours = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    dayOfWeek: day,
    enabled: formData.get(`day-${day}-enabled`) === "on",
    startMin: timeToMinutes(String(formData.get(`day-${day}-start`) ?? "")) ?? 9 * 60,
    endMin: closingTimeToMinutes(String(formData.get(`day-${day}-end`) ?? "")) ?? 17 * 60,
  }));
  const parsed = workerSchema.safeParse({
    id: String(formData.get("workerId") ?? "").trim() || undefined,
    customName: String(formData.get("customName") ?? ""),
    role: String(formData.get("role") ?? ""),
    customRole: String(formData.get("customRole") ?? ""),
    hours,
  });
  if (!parsed.success) return { ok: false, error: dict.workers.invalid };
  const role = normalizeWorkerRole(parsed.data.role, parsed.data.customRole);
  if (!role) return { ok: false, error: dict.workers.invalid };

  const input = {
    customName: parsed.data.customName,
    role,
    hours: parsed.data.hours,
  };
  const result = parsed.data.id
    ? await updateWorker(user.tenantId, parsed.data.id, input)
    : await createWorker(user.tenantId, input);
  if (!result.ok) {
    const error =
      result.error === "limit" ? dict.workers.limit : result.error === "invalid" ? dict.workers.invalid : dict.workers.missing;
    return { ok: false, error };
  }
  revalidatePath("/dashboard/agent");
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
  return { ok: true, error: "" };
}

export async function deleteWorkerAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("workerId") ?? "");
  if (!id) return;
  await deleteWorker(user.tenantId, id);
  revalidatePath("/dashboard/agent");
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
}

/** The dropdown next to a booking. Empty value means "no worker yet". */
export async function assignWorkerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const parsed = assignWorkerSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    workerId: String(formData.get("workerId") ?? ""),
  });
  if (!parsed.success) return { ok: false, error: dict.appointments.unavailable };
  const result = await assignAppointmentWorker(
    user.tenantId,
    parsed.data.appointmentId,
    parsed.data.workerId || null,
  );
  if (!result.ok) {
    return {
      ok: false,
      error: result.error === "conflict" ? dict.appointments.workerConflict : dict.appointments.unavailable,
    };
  }
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
  return { ok: true, error: "" };
}

/** WhatsApp Cloud API: credentials, webhook token, on/off. */
export async function saveWhatsAppChannelAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const parsed = whatsAppChannelSchema.safeParse({
    wabaId: String(formData.get("wabaId") ?? ""),
    phoneNumberId: String(formData.get("phoneNumberId") ?? ""),
    displayPhoneNumber: String(formData.get("displayPhoneNumber") ?? ""),
    accessToken: String(formData.get("accessToken") ?? ""),
    appSecret: String(formData.get("appSecret") ?? ""),
    verifyToken: String(formData.get("verifyToken") ?? ""),
    enabled: formData.get("channelEnabled") === "on",
  });
  if (!parsed.success) return { ok: false, error: dict.channels.connect.invalid };

  const current = await readChannelSecrets(user.tenantId, "whatsapp");
  const ready =
    Boolean(parsed.data.phoneNumberId) &&
    Boolean(parsed.data.accessToken || current.secrets.accessToken) &&
    Boolean(parsed.data.appSecret || current.secrets.appSecret) &&
    Boolean(parsed.data.verifyToken || current.secrets.verifyToken);
  if (parsed.data.enabled && !ready) return { ok: false, error: dict.channels.connect.incomplete };

  await saveChannelConfig(user.tenantId, "whatsapp", {
    fields: {
      wabaId: parsed.data.wabaId,
      phoneNumberId: parsed.data.phoneNumberId,
      displayPhoneNumber: parsed.data.displayPhoneNumber,
    },
    secrets: {
      accessToken: parsed.data.accessToken,
      appSecret: parsed.data.appSecret,
      verifyToken: parsed.data.verifyToken,
    },
    enabled: parsed.data.enabled && ready,
  });
  revalidatePath("/dashboard/whatsapp");
  revalidatePath("/dashboard/whatsapp/settings");
  return { ok: true, error: "" };
}

/** Phone AI: Twilio-compatible account, token, and the number callers dial. */
export async function savePhoneChannelAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const parsed = phoneChannelSchema.safeParse({
    accountSid: String(formData.get("accountSid") ?? ""),
    phoneNumber: String(formData.get("phoneNumber") ?? ""),
    authToken: String(formData.get("authToken") ?? ""),
    elevenLabsApiKey: String(formData.get("elevenLabsApiKey") ?? ""),
    elevenLabsVoiceId: String(formData.get("elevenLabsVoiceId") ?? ""),
    clearElevenLabsApiKey: formData.get("clearElevenLabsApiKey") === "on",
    enabled: formData.get("channelEnabled") === "on",
  });
  if (!parsed.success) return { ok: false, error: dict.channels.connect.invalid };
  if (parsed.data.elevenLabsVoiceId && !/^[A-Za-z0-9]{10,40}$/.test(parsed.data.elevenLabsVoiceId)) {
    return { ok: false, error: dict.phoneAi.elevenLabs.invalid };
  }

  const current = await readChannelSecrets(user.tenantId, "phone");
  const ready = Boolean(parsed.data.accountSid) && Boolean(parsed.data.authToken || current.secrets.authToken);
  if (parsed.data.enabled && !ready) return { ok: false, error: dict.channels.connect.incomplete };

  await saveChannelConfig(user.tenantId, "phone", {
    fields: {
      accountSid: parsed.data.accountSid,
      phoneNumber: parsed.data.phoneNumber,
      elevenLabsVoiceId: parsed.data.elevenLabsVoiceId,
    },
    secrets: {
      authToken: parsed.data.authToken,
      elevenLabsApiKey: parsed.data.elevenLabsApiKey,
    },
    clearSecrets: parsed.data.clearElevenLabsApiKey ? ["elevenLabsApiKey"] : [],
    enabled: parsed.data.enabled && ready,
  });
  revalidatePath("/dashboard/phone-ai");
  revalidatePath("/dashboard/phone-ai/voice");
  return { ok: true, error: "" };
}

export async function toggleChannelAction(formData: FormData) {
  const user = await requireUser();
  const channel = String(formData.get("channel") ?? "");
  if (channel !== "whatsapp" && channel !== "phone") return;
  await setChannelEnabled(user.tenantId, channel, formData.get("enabled") === "1");
  revalidatePath(channel === "whatsapp" ? "/dashboard/whatsapp" : "/dashboard/phone-ai");
  revalidatePath(channel === "whatsapp" ? "/dashboard/whatsapp/settings" : "/dashboard/phone-ai/voice");
}

export async function disconnectChannelAction(formData: FormData) {
  const user = await requireUser();
  const channel = String(formData.get("channel") ?? "");
  if (channel !== "whatsapp" && channel !== "phone") return;
  await disconnectChannel(user.tenantId, channel);
  revalidatePath(channel === "whatsapp" ? "/dashboard/whatsapp" : "/dashboard/phone-ai");
  revalidatePath(channel === "whatsapp" ? "/dashboard/whatsapp/settings" : "/dashboard/phone-ai/voice");
}
