"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDictionary, getLocale } from "@/i18n";
import type { Dictionary } from "@/i18n/ro";
import type { ConflictDetails } from "@/lib/appointments";
import { requireUser, destroySession } from "@/lib/auth";
import {
  BookingConflictError,
  bookRequestedSlot,
  bookStay,
  inspectBookingConflict,
  setAppointmentPaymentStatus,
  setAppointmentStatus,
  SlotUnavailableError,
} from "@/lib/booking";
import { normalizeWorkerRole } from "@/lib/booking-plan";
import { minutesFieldFromParts } from "@/lib/service-duration";
import {
  appointmentUpdateMinutes,
  DAY_MINUTES,
  endsAtFromMinutes,
  isKeptLegacyMinutes,
  readStayRequest,
  stayDayCount,
} from "@/lib/stay";
import { saveClientOverlay } from "@/lib/clients";
import {
  CHANNEL_ORDER_PRESETS,
  NOTIFICATION_EVENTS,
  loadTenantNotificationSettings,
  parseNotificationSettings,
  saveTenantNotificationSettings,
  type ChannelOrderPreset,
} from "@/lib/notifications/config";
import { setClientNotificationsOptOut } from "@/lib/notifications/opt-out";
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
import { closingTimeToMinutes, timeToMinutes, zonedWallTime } from "@/lib/time";
import { assignAppointmentWorker, createWorker, deleteWorker, updateWorker } from "@/lib/workers";
import {
  disconnectChannel,
  readChannelSecrets,
  saveChannelConfig,
  setChannelEnabled,
} from "@/lib/channels/store";
import {
  agentFormSchema,
  appointmentPaymentStatusSchema,
  appointmentSchema,
  appointmentStatusSchema,
  assignWorkerSchema,
  hasReachableContact,
  leadStatusSchema,
  phoneChannelSchema,
  slotPresetSchema,
  whatsAppChannelSchema,
  workerSchema,
} from "@/lib/validators";

export type ActionState = { ok: boolean; error: string; conflict?: ConflictDetails };

function formatConflictError(conflict: ConflictDetails, dict: Dictionary): string {
  if (conflict.reason === "hours") {
    if (conflict.workerName) {
      return dict.appointments.workerHoursError.replace("{worker}", conflict.workerName);
    }
    return dict.appointments.unavailable;
  }
  if (conflict.clash) {
    const range = conflict.clash.includesBuffer
      ? `${conflict.clash.timeRange} (${dict.appointments.conflictIncludesBuffer})`
      : conflict.clash.timeRange;
    if (conflict.workerName) {
      return dict.appointments.conflictWorkerWith
        .replace("{worker}", conflict.workerName)
        .replace("{client}", conflict.clash.clientName)
        .replace("{range}", range);
    }
    return dict.appointments.conflictWith
      .replace("{client}", conflict.clash.clientName)
      .replace("{range}", range);
  }
  if (conflict.workerName) return dict.appointments.workerConflict;
  return dict.appointments.conflict;
}

function resolveFormStartsAt(formData: FormData, timezone: string): Date | null {
  const startDate = String(formData.get("startDate") ?? "").trim();
  const startTime = String(formData.get("startTime") ?? "").trim();
  if (startDate && startTime) {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
    const timeMinutes = timeToMinutes(startTime);
    if (!dateMatch || timeMinutes == null || timeMinutes >= DAY_MINUTES) return null;
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const result = zonedWallTime(
      year,
      month,
      day,
      Math.floor(timeMinutes / 60),
      timeMinutes % 60,
      timezone,
    );
    return Number.isNaN(result.getTime()) ? null : result;
  }
  const raw = String(formData.get("startsAt") ?? "").trim();
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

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

export async function saveClientCardAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const clientKey = String(formData.get("clientKey") ?? "");
  const saved = await saveClientOverlay(user.tenantId, clientKey, {
    staffNotes: String(formData.get("staffNotes") ?? ""),
    preferences: {
      preferredWorker: String(formData.get("preferredWorker") ?? ""),
      preferredTime: String(formData.get("preferredTime") ?? ""),
      notes: String(formData.get("preferenceNotes") ?? ""),
    },
  });
  if (!saved) return { ok: false, error: dict.customers.missing };
  revalidatePath("/dashboard/clienti");
  revalidatePath(`/dashboard/clienti/${encodeURIComponent(saved.clientKey)}`);
  return { ok: true, error: "" };
}

export async function setClientBlockedAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const clientKey = String(formData.get("clientKey") ?? "");
  const isBlocked = formData.get("isBlocked") === "1";
  const saved = await saveClientOverlay(user.tenantId, clientKey, {
    isBlocked,
    blockedReason: String(formData.get("blockedReason") ?? ""),
  });
  if (!saved) return { ok: false, error: dict.customers.missing };
  revalidatePath("/dashboard/clienti");
  revalidatePath(`/dashboard/clienti/${encodeURIComponent(saved.clientKey)}`);
  revalidatePath("/dashboard/programari");
  return { ok: true, error: "" };
}

export async function saveNotificationSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const current = await loadTenantNotificationSettings(user.tenantId);
  const presetRaw = String(formData.get("channelOrder") ?? "whatsapp_sms");
  const preset = (presetRaw in CHANNEL_ORDER_PRESETS ? presetRaw : "whatsapp_sms") as ChannelOrderPreset;
  const events = { ...current.events };
  const templateNames = { ...current.templateNames };
  for (const event of NOTIFICATION_EVENTS) {
    events[event] = formData.get(`event_${event}`) === "1";
    templateNames[event] = String(formData.get(`template_${event}`) ?? "");
  }
  await saveTenantNotificationSettings(
    user.tenantId,
    parseNotificationSettings({
      ...current,
      enabled: formData.get("enabled") === "1",
      events,
      channelOrder: [...CHANNEL_ORDER_PRESETS[preset]],
      language: String(formData.get("language") ?? "ro"),
      quietHours: {
        enabled: formData.get("quietHoursEnabled") === "1",
        start: String(formData.get("quietStart") ?? current.quietHours.start),
        end: String(formData.get("quietEnd") ?? current.quietHours.end),
      },
      templateNames,
      smsSender: String(formData.get("smsSender") ?? ""),
      smsMessagingServiceSid: String(formData.get("smsMessagingServiceSid") ?? ""),
      skipRemindersForBlocked: formData.get("skipRemindersForBlocked") === "1",
      emailEnabled: formData.get("emailEnabled") === "1",
    }),
  );
  revalidatePath("/dashboard/notificari");
  revalidatePath("/dashboard/whatsapp/automations");
  return { ok: true, error: "" };
}

export async function setClientNotificationsOptOutAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const clientKey = String(formData.get("clientKey") ?? "");
  const saved = await setClientNotificationsOptOut({
    tenantId: user.tenantId,
    clientKey,
    optedOut: formData.get("optedOut") === "1",
  });
  if (!saved) return { ok: false, error: dict.customers.missing };
  revalidatePath("/dashboard/clienti");
  revalidatePath(`/dashboard/clienti/${encodeURIComponent(saved.clientKey)}`);
  revalidatePath("/dashboard/notificari");
  return { ok: true, error: "" };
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
    buffers: formData.getAll("serviceBufferMin").map(String),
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
  const services = built.services.map(({ name, durationMin, bufferMin, price, currency, note }) => ({
    name,
    durationMin,
    ...(bufferMin != null ? { bufferMin } : {}),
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
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const db = tenantDb(user.tenantId);
  const profile = await db.agentProfile.findFirst();
  if (!profile) return { ok: false, error: dict.appointments.unavailable };
  const startsAt = resolveFormStartsAt(formData, profile.timezone);
  const parsed = appointmentSchema.safeParse({
    clientName: formData.get("clientName"),
    clientPhone: String(formData.get("clientPhone") ?? ""),
    clientEmail: String(formData.get("clientEmail") ?? ""),
    service: String(formData.get("service") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    workerId: String(formData.get("workerId") ?? ""),
    startsAt: startsAt ? startsAt.toISOString() : "",
  });
  if (!parsed.success || !startsAt || !hasReachableContact(parsed.data?.clientPhone ?? "", parsed.data?.clientEmail ?? "")) {
    return { ok: false, error: dict.appointments.missing };
  }
  const workerId = parsed.data.workerId || null;
  const durationReq = readStayRequest({ durationMinutes: formData.get("durationMinutes") });
  const targetMinutes = durationReq.kind === "minutes" ? durationReq.minutes : profile.slotMinutes;
  const targetEndsAt = endsAtFromMinutes(startsAt, targetMinutes, profile.timezone);
  try {
    await bookRequestedSlot(user.tenantId, {
      startsAt,
      endsAt: targetEndsAt,
      durationMinutes: formData.get("durationMinutes"),
      clientName: parsed.data.clientName,
      clientPhone: parsed.data.clientPhone,
      clientEmail: parsed.data.clientEmail,
      service: parsed.data.service,
      notes: parsed.data.notes,
      workerId,
      source: "dashboard",
      allowPast: true,
    });
  } catch (error) {
    if (error instanceof BookingConflictError || error instanceof SlotUnavailableError) {
      const reason = error instanceof BookingConflictError ? "conflict" : "hours";
      const conflict = await inspectBookingConflict(user.tenantId, {
        startsAt,
        endsAt: targetEndsAt,
        service: parsed.data.service,
        workerId,
        locale,
        reason,
      });
      return { ok: false, error: formatConflictError(conflict, dict), conflict };
    }
    throw error;
  }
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
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const id = String(formData.get("id") ?? "");
  const db = tenantDb(user.tenantId);
  const existing = await db.appointment.findFirst({ where: { id } });
  const profile = await db.agentProfile.findFirst();
  if (!existing || !profile) return { ok: false, error: dict.appointments.unavailable };
  const startsAt = resolveFormStartsAt(formData, profile.timezone);
  const parsed = appointmentSchema.safeParse({
    clientName: formData.get("clientName"),
    clientPhone: String(formData.get("clientPhone") ?? ""),
    clientEmail: String(formData.get("clientEmail") ?? ""),
    service: String(formData.get("service") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    workerId:
      formData.has("workerId")
        ? String(formData.get("workerId") ?? "")
        : existing.workerId ?? "",
    startsAt: startsAt ? startsAt.toISOString() : "",
  });
  if (!parsed.success || !startsAt || !hasReachableContact(parsed.data.clientPhone, parsed.data.clientEmail)) {
    return { ok: false, error: dict.appointments.missing };
  }
  const postedText = String(formData.get("durationMinutes") ?? "").trim();
  const postedMinutes = /^\d+$/.test(postedText) ? Number(postedText) : null;
  const request = readStayRequest({ durationMinutes: formData.get("durationMinutes") });
  const preservedDays = stayDayCount(existing.startsAt, existing.endsAt, profile.timezone);
  const existingMinutes =
    preservedDays != null
      ? preservedDays * DAY_MINUTES
      : Math.round((existing.endsAt.getTime() - existing.startsAt.getTime()) / 60_000);
  const decision = appointmentUpdateMinutes({ requested: request, postedMinutes, existingMinutes });
  if (!decision.ok) return { ok: false, error: dict.appointments.unavailable };
  const minutes = decision.minutes;
  const targetEndsAt = endsAtFromMinutes(startsAt, minutes, profile.timezone);
  const workerId = parsed.data.workerId || null;
  try {
    const updated = await bookStay(user.tenantId, {
      startsAt,
      endsAt: targetEndsAt,
      clientName: parsed.data.clientName,
      clientPhone: parsed.data.clientPhone,
      clientEmail: parsed.data.clientEmail,
      service: parsed.data.service,
      notes: parsed.data.notes,
      workerId,
      ignoreAppointmentId: id,
      allowPast: true,
      keepLegacyDuration: decision.keepLegacyDuration,
    });
    if (!updated) return { ok: false, error: dict.appointments.unavailable };
  } catch (error) {
    if (error instanceof BookingConflictError || error instanceof SlotUnavailableError) {
      const reason = error instanceof BookingConflictError ? "conflict" : "hours";
      const conflict = await inspectBookingConflict(user.tenantId, {
        startsAt,
        endsAt: targetEndsAt,
        service: parsed.data.service,
        workerId,
        ignoreAppointmentId: id,
        locale,
        reason,
        keepLegacyDuration: decision.keepLegacyDuration,
      });
      return { ok: false, error: formatConflictError(conflict, dict), conflict };
    }
    throw error;
  }
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
  return { ok: true, error: "" };
}

export async function appointmentStatusAction(formData: FormData) {
  const user = await requireUser();
  const parsed = appointmentStatusSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    status: formData.get("status"),
  });
  if (!parsed.success) return;
  try {
    await setAppointmentStatus(user.tenantId, parsed.data.id, parsed.data.status);
  } catch (error) {
    if (error instanceof BookingConflictError) return;
    throw error;
  }
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
}

export async function setAppointmentStatusAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const parsed = appointmentStatusSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    status: formData.get("status"),
  });
  if (!parsed.success) return { ok: false, error: dict.appointments.unavailable };
  try {
    const updated = await setAppointmentStatus(user.tenantId, parsed.data.id, parsed.data.status);
    if (!updated) return { ok: false, error: dict.appointments.unavailable };
  } catch (error) {
    if (error instanceof BookingConflictError) {
      const db = tenantDb(user.tenantId);
      const current = await db.appointment.findFirst({ where: { id: parsed.data.id } });
      if (current) {
        const conflict = await inspectBookingConflict(user.tenantId, {
          startsAt: current.startsAt,
          endsAt: current.endsAt,
          service: current.service,
          workerId: current.workerId,
          ignoreAppointmentId: current.id,
          locale,
          reason: "conflict",
        });
        return { ok: false, error: formatConflictError(conflict, dict), conflict };
      }
      return { ok: false, error: dict.appointments.conflict };
    }
    throw error;
  }
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
  return { ok: true, error: "" };
}

export async function setAppointmentPaymentStatusAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const parsed = appointmentPaymentStatusSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    paymentStatus: formData.get("paymentStatus"),
  });
  if (!parsed.success) return { ok: false, error: dict.appointments.unavailable };
  const updated = await setAppointmentPaymentStatus(
    user.tenantId,
    parsed.data.id,
    parsed.data.paymentStatus,
  );
  if (!updated) return { ok: false, error: dict.appointments.unavailable };
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
  return { ok: true, error: "" };
}

/** The slot length and default post-service buffer apply to the whole business, so they live on the agent profile. */
export async function saveSlotPresetAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dict = await getDictionary();
  const rawBuffer = formData.get("defaultBufferMinutes");
  const parsed = slotPresetSchema.safeParse({
    slotMinutes: formData.get("slotMinutes"),
    ...(rawBuffer !== null ? { defaultBufferMinutes: rawBuffer } : {}),
  });
  if (!parsed.success) return { ok: false, error: dict.workers.invalid };
  const db = tenantDb(user.tenantId);
  await db.agentProfile.updateMany({
    where: {},
    data: {
      slotMinutes: parsed.data.slotMinutes,
      ...(parsed.data.defaultBufferMinutes !== undefined
        ? { defaultBufferMinutes: parsed.data.defaultBufferMinutes }
        : {}),
    },
  });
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
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const parsed = assignWorkerSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    workerId: String(formData.get("workerId") ?? ""),
  });
  if (!parsed.success) return { ok: false, error: dict.appointments.unavailable };
  const workerId = parsed.data.workerId || null;
  const result = await assignAppointmentWorker(
    user.tenantId,
    parsed.data.appointmentId,
    workerId,
  );
  if (!result.ok) {
    if (result.error === "conflict" || result.error === "hours") {
      const db = tenantDb(user.tenantId);
      const current = await db.appointment.findFirst({ where: { id: parsed.data.appointmentId } });
      if (current) {
        const conflict = await inspectBookingConflict(user.tenantId, {
          startsAt: current.startsAt,
          endsAt: current.endsAt,
          service: current.service,
          workerId,
          ignoreAppointmentId: current.id,
          locale,
          reason: result.error,
        });
        return { ok: false, error: formatConflictError(conflict, dict), conflict };
      }
    }
    return {
      ok: false,
      error: result.error === "conflict" ? dict.appointments.workerConflict : dict.appointments.unavailable,
    };
  }
  revalidatePath("/dashboard/programari");
  revalidatePath("/dashboard");
  return { ok: true, error: "" };
}

/**
 * Drag-and-drop reschedule / reassignment. Reuses stay hours checks, worker
 * assignment, clash inspection, and post-service buffer math from Etapa 1.
 */
export async function rescheduleAppointmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const id = String(formData.get("id") ?? "");
  const startsAtRaw = String(formData.get("startsAt") ?? "").trim();
  const startsAt = startsAtRaw ? new Date(startsAtRaw) : null;
  if (!id || !startsAt || Number.isNaN(startsAt.getTime())) {
    return { ok: false, error: dict.appointments.unavailable };
  }
  const db = tenantDb(user.tenantId);
  const existing = await db.appointment.findFirst({ where: { id } });
  const profile = await db.agentProfile.findFirst();
  if (!existing || !profile) return { ok: false, error: dict.appointments.unavailable };

  const workerPosted = formData.has("workerId");
  const workerId = workerPosted ? String(formData.get("workerId") ?? "") || null : existing.workerId;
  const preservedDays = stayDayCount(existing.startsAt, existing.endsAt, profile.timezone);
  const existingMinutes =
    preservedDays != null
      ? preservedDays * DAY_MINUTES
      : Math.round((existing.endsAt.getTime() - existing.startsAt.getTime()) / 60_000);
  const keepLegacyDuration = isKeptLegacyMinutes(existingMinutes);
  const targetEndsAt = endsAtFromMinutes(startsAt, existingMinutes, profile.timezone);
  const timeChanged = startsAt.getTime() !== existing.startsAt.getTime();
  const workerChanged = (workerId ?? null) !== (existing.workerId ?? null);

  if (!timeChanged && !workerChanged) return { ok: true, error: "" };

  try {
    if (!timeChanged && workerChanged) {
      const assigned = await assignAppointmentWorker(user.tenantId, id, workerId);
      if (!assigned.ok) {
        const reason = assigned.error === "hours" ? "hours" : assigned.error === "conflict" ? "conflict" : null;
        if (reason) {
          const conflict = await inspectBookingConflict(user.tenantId, {
            startsAt: existing.startsAt,
            endsAt: existing.endsAt,
            service: existing.service,
            workerId,
            ignoreAppointmentId: existing.id,
            locale,
            reason,
          });
          return { ok: false, error: formatConflictError(conflict, dict), conflict };
        }
        return { ok: false, error: dict.appointments.unavailable };
      }
    } else {
      const updated = await bookStay(user.tenantId, {
        startsAt,
        endsAt: targetEndsAt,
        clientName: existing.clientName,
        clientPhone: existing.clientPhone,
        clientEmail: existing.clientEmail,
        service: existing.service,
        notes: existing.notes,
        workerId,
        ignoreAppointmentId: id,
        allowPast: true,
        keepLegacyDuration,
      });
      if (!updated) return { ok: false, error: dict.appointments.unavailable };
    }
  } catch (error) {
    if (error instanceof BookingConflictError || error instanceof SlotUnavailableError) {
      const reason = error instanceof BookingConflictError ? "conflict" : "hours";
      const conflict = await inspectBookingConflict(user.tenantId, {
        startsAt,
        endsAt: targetEndsAt,
        service: existing.service,
        workerId,
        ignoreAppointmentId: id,
        locale,
        reason,
        keepLegacyDuration,
      });
      return { ok: false, error: formatConflictError(conflict, dict), conflict };
    }
    throw error;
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
