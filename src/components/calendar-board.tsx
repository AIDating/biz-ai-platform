"use client";

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  createAppointmentAction,
  setAppointmentPaymentStatusAction,
  setAppointmentStatusAction,
  updateAppointmentAction,
  type ActionState,
} from "@/app/dashboard/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Dictionary } from "@/i18n/ro";
import {
  APPOINTMENT_STATUSES,
  allowedStatusTransitions,
  statusBadgeTone,
  togglePaymentStatus,
  type AppointmentStatus,
  type ConflictDetails,
} from "@/lib/appointments";
import type { CalendarAppointment, CalendarDay, CalendarServiceOption } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { durationAfterServicePick } from "@/lib/service-duration";
import { bookingDurationChoices, formatDurationLabel } from "@/lib/stay";
import { formatDay, formatWhen, parseDayKey, zonedParts } from "@/lib/time";

const initial: ActionState = { ok: false, error: "" };

const STATUS_BORDER_CLASS: Record<AppointmentStatus, string> = {
  booked: "border-l-amber-400",
  confirmed: "border-l-sky-400",
  in_progress: "border-l-[#e10600]",
  completed: "border-l-emerald-400",
  cancelled: "border-l-white/25",
  no_show: "border-l-rose-400",
};

const STATUS_PILL_CLASS: Record<AppointmentStatus, string> = {
  booked: "bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/35",
  confirmed: "bg-sky-500/15 text-sky-200 ring-1 ring-sky-400/35",
  in_progress: "bg-[#e10600]/20 text-rose-200 ring-1 ring-[#e10600]/50",
  completed: "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/35",
  cancelled: "bg-white/10 text-muted-foreground ring-1 ring-white/15",
  no_show: "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/35",
};

type CreateDraft = {
  date: string;
  time: string;
  startsAt: string;
  durationMinutes: number;
  dayLabel: string;
};

export function CalendarBoard({
  days,
  released,
  prevWeek,
  nextWeek,
  weekStart,
  timezone,
  slotMinutes,
  defaultBufferMinutes,
  services,
  workers,
  locale,
  dict,
}: {
  days: CalendarDay[];
  released: CalendarAppointment[];
  prevWeek: string;
  nextWeek: string;
  weekStart: string;
  timezone: string;
  slotMinutes: number;
  defaultBufferMinutes: number;
  services: CalendarServiceOption[];
  workers: { id: string; name: string }[];
  locale: "ro" | "en";
  dict: Dictionary;
}) {
  const [createDraft, setCreateDraft] = useState<CreateDraft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const activeById = useMemo(() => {
    const map = new Map<string, CalendarAppointment>();
    for (const day of days) {
      for (const stay of day.stays) map.set(stay.id, stay);
      for (const slot of day.slots) {
        if (slot.appointment) map.set(slot.appointment.id, slot.appointment);
      }
    }
    return map;
  }, [days]);

  const editing = editingId ? activeById.get(editingId) ?? null : null;

  const syncCreateSchedule = useCallback(
    (date: string, time: string) => {
      const parsed = parseDayKey(date, timezone);
      setCreateDraft((current) =>
        current
          ? {
              ...current,
              date,
              time,
              dayLabel: parsed ? formatDay(parsed, timezone, locale) : current.dayLabel,
            }
          : current,
      );
    },
    [locale, timezone],
  );

  function openManualCreate() {
    const today = days.find((day) => day.isToday) ?? days[0];
    const firstFree =
      today?.slots.find((slot) => !slot.appointment) ??
      days.flatMap((day) => day.slots).find((slot) => !slot.appointment);
    if (firstFree) {
      const parts = toZonedDateAndTime(firstFree.startsAt, timezone);
      const slotDay = days.find((day) => day.slots.some((slot) => slot.startsAt === firstFree.startsAt));
      setCreateDraft({
        date: parts.date,
        time: parts.time,
        startsAt: firstFree.startsAt,
        durationMinutes: minutesBetween(firstFree.startsAt, firstFree.endsAt),
        dayLabel: slotDay?.label ?? today?.label ?? weekStart,
      });
      return;
    }
    setCreateDraft({
      date: today?.date ?? weekStart,
      time: "09:00",
      startsAt: "",
      durationMinutes: slotMinutes,
      dayLabel: today?.label ?? weekStart,
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/dashboard/programari?week=${prevWeek}`}>{dict.appointments.prev}</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/programari">{dict.appointments.thisWeek}</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/dashboard/programari?week=${nextWeek}`}>{dict.appointments.next}</Link>
          </Button>
          <Button type="button" size="sm" onClick={openManualCreate}>
            + {dict.appointments.newBooking}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {defaultBufferMinutes > 0 ? (
            <Badge tone="neutral">
              {dict.appointments.bufferBadge.replace("{minutes}", String(defaultBufferMinutes))}
            </Badge>
          ) : null}
          <span>{weekStart}</span>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{dict.appointments.pick}</p>
      <div className="grid gap-3 lg:grid-cols-7">
        {days.map((day) => (
          <section
            key={day.date}
            className={cn("rounded-3xl border bg-card p-3", day.isToday && "border-[#e10600]")}
          >
            <h3 className="mb-2 text-sm font-medium capitalize">{day.label}</h3>
            {day.closed && day.slots.length === 0 && day.stays.length === 0 ? (
              <p className="text-xs text-muted-foreground">{dict.appointments.closed}</p>
            ) : null}
            <div className="space-y-1.5">
              {day.stays.map((stay) => (
                <button
                  key={stay.id}
                  type="button"
                  onClick={() => setEditingId(stay.id)}
                  className={cn(
                    "w-full rounded-2xl border border-white/15 border-l-4 bg-white/[0.06] px-2.5 py-2 text-left text-xs text-foreground transition hover:bg-white/[0.11]",
                    STATUS_BORDER_CLASS[stay.status],
                  )}
                >
                  {stay.continues ? (
                    <span className="block text-[0.7em] font-medium text-muted-foreground">
                      {dict.appointments.continues}
                    </span>
                  ) : null}
                  <span className="block font-medium break-words">{stay.stayLabel}</span>
                  <span className="block truncate font-medium">{stay.clientName}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1">
                    <StatusPill status={stay.status} label={dict.status[stay.status]} />
                    <PaymentPill
                      paid={stay.paymentStatus === "paid"}
                      label={dict.paymentStatus[stay.paymentStatus]}
                    />
                  </span>
                </button>
              ))}
              {day.slots.map((slot) =>
                slot.appointment ? (
                  <button
                    key={`${slot.appointment.id}-${slot.startsAt}`}
                    type="button"
                    onClick={() => setEditingId(slot.appointment!.id)}
                    className={cn(
                      "w-full rounded-2xl border border-white/15 border-l-4 bg-white/[0.06] px-2.5 py-2 text-left text-xs text-foreground transition hover:bg-white/[0.11]",
                      STATUS_BORDER_CLASS[slot.appointment.status],
                    )}
                  >
                    <span className="flex items-center justify-between gap-1">
                      <span className="font-medium">{slot.timeLabel}</span>
                      <PaymentPill
                        paid={slot.appointment.paymentStatus === "paid"}
                        label={dict.paymentStatus[slot.appointment.paymentStatus]}
                      />
                    </span>
                    <span className="mt-0.5 block truncate font-medium">{slot.appointment.clientName}</span>
                    {slot.appointment.service ? (
                      <span className="block truncate text-[0.72em] text-muted-foreground">
                        {slot.appointment.service}
                      </span>
                    ) : null}
                    {minutesBetween(slot.appointment.startsAt, slot.appointment.endsAt) >= 60 ? (
                      <span className="block truncate text-[0.7em] text-muted-foreground">
                        {formatDurationLabel(
                          minutesBetween(slot.appointment.startsAt, slot.appointment.endsAt),
                          locale,
                        )}
                      </span>
                    ) : null}
                    <span className="block truncate text-[0.7em] text-muted-foreground">
                      {slot.appointment.workerName || dict.appointments.workerUnassigned}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1">
                      <StatusPill
                        status={slot.appointment.status}
                        label={dict.status[slot.appointment.status]}
                      />
                      {slot.appointment.bufferMinutes > 0 ? (
                        <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          +{slot.appointment.bufferMinutes}m
                        </span>
                      ) : null}
                    </span>
                  </button>
                ) : (
                  <button
                    key={slot.startsAt}
                    type="button"
                    onClick={() => {
                      const parts = toZonedDateAndTime(slot.startsAt, timezone);
                      setCreateDraft({
                        date: parts.date,
                        time: parts.time,
                        startsAt: slot.startsAt,
                        durationMinutes: minutesBetween(slot.startsAt, slot.endsAt),
                        dayLabel: day.label,
                      });
                    }}
                    className="w-full rounded-2xl border border-dashed px-2 py-2 text-left text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                  >
                    {slot.timeLabel}
                  </button>
                ),
              )}
            </div>
          </section>
        ))}
      </div>

      {released.length > 0 ? (
        <ReleasedAppointmentsList
          items={released}
          timezone={timezone}
          locale={locale}
          dict={dict}
        />
      ) : null}

      <Dialog open={Boolean(createDraft)} onOpenChange={(open) => !open && setCreateDraft(null)}>
        <DialogContent
          closeLabel={dict.common.close}
          className="max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>{dict.appointments.bookTitle}</DialogTitle>
            {createDraft ? (
              <p className="text-sm text-muted-foreground">
                {createDraft.dayLabel} · {createDraft.time}
              </p>
            ) : null}
          </DialogHeader>
          {createDraft ? (
            <BookingForm
              key="manual-create"
              mode="create"
              initialDate={createDraft.date}
              initialTime={createDraft.time}
              startsAt={createDraft.startsAt}
              durationMinutes={createDraft.durationMinutes}
              services={services}
              workers={workers}
              locale={locale}
              dict={dict}
              onScheduleChange={syncCreateSchedule}
              onDone={() => setCreateDraft(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditingId(null)}>
        <DialogContent
          closeLabel={dict.common.close}
          className="max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>{dict.appointments.editTitle}</DialogTitle>
            {editing?.stayLabel ? <p className="text-sm text-muted-foreground">{editing.stayLabel}</p> : null}
          </DialogHeader>
          {editing ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/12 bg-white/[0.03] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusBadgeTone(editing.status)}>{dict.status[editing.status]}</Badge>
                  <PaymentPill
                    paid={editing.paymentStatus === "paid"}
                    label={dict.paymentStatus[editing.paymentStatus]}
                  />
                  {editing.bufferMinutes > 0 ? (
                    <span className="text-xs text-muted-foreground">
                      {dict.appointments.bufferBadge.replace("{minutes}", String(editing.bufferMinutes))} ·{" "}
                      {dict.appointments.busyUntil.replace("{time}", editing.busyUntilLabel)}
                    </span>
                  ) : null}
                </div>
                <PaymentToggleButton appointment={editing} dict={dict} />
              </div>

              <StatusControls
                appointment={editing}
                dict={dict}
                onReleased={() => setEditingId(null)}
              />

              <BookingForm
                key={`${editing.id}-${editing.startsAt}-${editing.endsAt}-${editing.workerId ?? "none"}`}
                mode="edit"
                id={editing.id}
                initialDate={toZonedDateAndTime(editing.startsAt, timezone).date}
                initialTime={toZonedDateAndTime(editing.startsAt, timezone).time}
                startsAt={editing.startsAt}
                durationMinutes={minutesBetween(editing.startsAt, editing.endsAt)}
                services={services}
                workers={workers}
                locale={locale}
                dict={dict}
                defaults={editing}
                onDone={() => setEditingId(null)}
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatusPill({ status, label }: { status: AppointmentStatus; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium leading-none",
        STATUS_PILL_CLASS[status],
      )}
    >
      {label}
    </span>
  );
}

function PaymentPill({ paid, label }: { paid: boolean; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium leading-none",
        paid
          ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
          : "bg-white/8 text-muted-foreground ring-1 ring-white/15",
      )}
    >
      {label}
    </span>
  );
}

function PaymentToggleButton({
  appointment,
  dict,
}: {
  appointment: CalendarAppointment;
  dict: Dictionary;
}) {
  const [state, formAction, pending] = useActionState(setAppointmentPaymentStatusAction, initial);
  const nextPayment = togglePaymentStatus(appointment.paymentStatus);
  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="id" value={appointment.id} />
      <input type="hidden" name="paymentStatus" value={nextPayment} />
      <Button
        type="submit"
        size="sm"
        variant={nextPayment === "paid" ? "secondary" : "outline"}
        disabled={pending}
      >
        {nextPayment === "paid" ? dict.appointments.markPaid : dict.appointments.markUnpaid}
      </Button>
      {state.error ? <span className="text-xs text-destructive">{state.error}</span> : null}
    </form>
  );
}

function StatusControls({
  appointment,
  dict,
  onReleased,
}: {
  appointment: CalendarAppointment;
  dict: Dictionary;
  onReleased: () => void;
}) {
  const [state, formAction, pending] = useActionState(setAppointmentStatusAction, initial);
  const [submittedStatus, setSubmittedStatus] = useState<AppointmentStatus | null>(null);
  const transitions = new Set(allowedStatusTransitions(appointment.status));
  const releaseGeneration = useRef(0);
  const pendingGeneration = useRef(0);

  useEffect(() => {
    if (pending) {
      pendingGeneration.current = releaseGeneration.current;
      return;
    }
    if (pendingGeneration.current === 0) return;
    const finishedGeneration = pendingGeneration.current;
    pendingGeneration.current = 0;
    if (
      state.ok &&
      finishedGeneration === releaseGeneration.current &&
      (submittedStatus === "cancelled" || submittedStatus === "no_show")
    ) {
      onReleased();
    }
  }, [pending, state.ok, submittedStatus, onReleased]);

  return (
    <div className="space-y-2 rounded-2xl border border-white/12 p-3">
      <p className="text-xs font-medium text-muted-foreground">{dict.appointments.statusLabel}</p>
      <div className="flex flex-wrap gap-1.5">
        {APPOINTMENT_STATUSES.map((status) => {
          const isCurrent = status === appointment.status;
          if (isCurrent) {
            return (
              <span
                key={status}
                aria-current="true"
                className={cn(
                  "inline-flex h-8 items-center rounded-md px-3 text-xs font-semibold",
                  STATUS_PILL_CLASS[status],
                )}
              >
                {dict.status[status]}
              </span>
            );
          }
          if (!transitions.has(status)) return null;
          return (
            <form
              key={status}
              action={formAction}
              onSubmit={() => {
              setSubmittedStatus(status);
              if (status === "cancelled" || status === "no_show") {
                releaseGeneration.current += 1;
              }
            }}
            >
              <input type="hidden" name="id" value={appointment.id} />
              <input type="hidden" name="status" value={status} />
              <Button
                type="submit"
                size="sm"
                variant={status === "cancelled" || status === "no_show" ? "destructive" : "secondary"}
                disabled={pending}
              >
                {dict.status[status]}
              </Button>
            </form>
          );
        })}
      </div>
      {state.error ? (
        <ConflictAlert error={state.error} conflict={state.conflict} dict={dict} />
      ) : null}
    </div>
  );
}

function ReleasedAppointmentsList({
  items,
  timezone,
  locale,
  dict,
}: {
  items: CalendarAppointment[];
  timezone: string;
  locale: "ro" | "en";
  dict: Dictionary;
}) {
  const [state, formAction, pending] = useActionState(setAppointmentStatusAction, initial);
  return (
    <section className="cc-glass space-y-3 rounded-3xl p-4 sm:p-5">
      <div>
        <h2 className="text-base font-medium">{dict.appointments.releasedTitle}</h2>
        <p className="text-xs text-muted-foreground">{dict.appointments.releasedHint}</p>
      </div>
      {state.error ? (
        <ConflictAlert error={state.error} conflict={state.conflict} dict={dict} />
      ) : null}
      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-foreground">{item.clientName}</span>
                <StatusPill status={item.status} label={dict.status[item.status]} />
                <PaymentPill
                  paid={item.paymentStatus === "paid"}
                  label={dict.paymentStatus[item.paymentStatus]}
                />
              </div>
              <p className="text-muted-foreground">
                {formatWhen(new Date(item.startsAt), timezone, locale)}
                {item.service ? ` · ${item.service}` : ""}
                {item.workerName ? ` · ${item.workerName}` : ""}
              </p>
            </div>
            <form action={formAction}>
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="status" value="booked" />
              <Button type="submit" size="sm" variant="outline" disabled={pending}>
                {dict.appointments.reopen}
              </Button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ConflictAlert({
  error,
  conflict,
  dict,
  onPickWorker,
}: {
  error: string;
  conflict?: ConflictDetails;
  dict: Dictionary;
  onPickWorker?: (workerId: string) => void;
}) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded-2xl border border-[#e10600]/45 bg-[#e10600]/10 p-3 text-xs"
    >
      <p className="font-medium text-rose-200">{error}</p>
      {conflict ? (
        conflict.availableWorkers.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-muted-foreground">{dict.appointments.availableWorkersLabel}</p>
            <div className="flex flex-wrap gap-1.5">
              {conflict.availableWorkers.map((worker) =>
                onPickWorker ? (
                  <button
                    key={worker.id}
                    type="button"
                    onClick={() => onPickWorker(worker.id)}
                    className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25"
                  >
                    {worker.name} · {worker.roleLabel}
                  </button>
                ) : (
                  <span
                    key={worker.id}
                    className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-200"
                  >
                    {worker.name} · {worker.roleLabel}
                  </span>
                ),
              )}
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground">{dict.appointments.noAvailableWorkers}</p>
        )
      ) : null}
    </div>
  );
}

function BookingForm({
  mode,
  id,
  initialDate,
  initialTime,
  startsAt,
  durationMinutes,
  services,
  workers,
  locale,
  dict,
  defaults,
  onScheduleChange,
  onDone,
}: {
  mode: "create" | "edit";
  id?: string;
  initialDate: string;
  initialTime: string;
  startsAt: string;
  durationMinutes: number;
  services: CalendarServiceOption[];
  workers: { id: string; name: string }[];
  locale: "ro" | "en";
  dict: Dictionary;
  defaults?: CalendarAppointment;
  onScheduleChange?: (date: string, time: string) => void;
  onDone: () => void;
}) {
  const action = mode === "create" ? createAppointmentAction : updateAppointmentAction;
  const [state, formAction, pending] = useActionState(action, initial);
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const [service, setService] = useState(defaults?.service ?? "");
  const [duration, setDuration] = useState(String(durationMinutes));
  const [workerId, setWorkerId] = useState(defaults?.workerId ?? "");
  const selectedMinutes = Number(duration);
  const durationChoices = bookingDurationChoices(
    Number.isFinite(selectedMinutes) ? selectedMinutes : durationMinutes,
  );

  useEffect(() => {
    if (state.ok) onDone();
  }, [state.ok, onDone]);

  useEffect(() => {
    onScheduleChange?.(date, time);
  }, [date, time, onScheduleChange]);

  function pickService(item: CalendarServiceOption) {
    setService(item.name);
    const next = durationAfterServicePick(mode, Number(duration) || durationMinutes, item.durationMin);
    setDuration(String(next));
  }

  return (
    <form action={formAction} className="space-y-3">
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <input type="hidden" name="startsAt" value={startsAt} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={dict.appointments.date}>
          <Input
            type="date"
            name="startDate"
            value={date}
            required
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Field label={dict.appointments.time}>
          <Input
            type="time"
            name="startTime"
            value={time}
            required
            onChange={(event) => setTime(event.target.value)}
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={dict.appointments.duration}>
          <select
            name="durationMinutes"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            className="h-11 w-full rounded-xl border bg-card px-3 text-sm"
          >
            {durationChoices.map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatDurationLabel(minutes, locale)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={dict.appointments.worker}>
          <select
            name="workerId"
            value={workerId}
            onChange={(event) => setWorkerId(event.target.value)}
            className="h-11 w-full rounded-xl border bg-card px-3 text-sm"
          >
            <option value="">{dict.appointments.workerUnassigned}</option>
            {workers.map((worker) => (
              <option key={worker.id} value={worker.id}>
                {worker.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">{dict.appointments.durationHint}</p>
      <Field label={dict.appointments.name}>
        <Input name="clientName" required defaultValue={defaults?.clientName ?? ""} maxLength={80} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={dict.appointments.phone}>
          <Input name="clientPhone" defaultValue={defaults?.clientPhone ?? ""} maxLength={40} />
        </Field>
        <Field label={dict.appointments.email}>
          <Input name="clientEmail" type="email" defaultValue={defaults?.clientEmail ?? ""} maxLength={120} />
        </Field>
      </div>
      <Field label={dict.appointments.service}>
        <Input name="service" value={service} onChange={(event) => setService(event.target.value)} maxLength={80} />
        {services.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {services.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => pickService(item)}
                className="rounded-full border px-2.5 py-1 text-xs hover:border-[#E10600]"
              >
                {[
                  item.name,
                  item.priceLabel,
                  item.bufferMin != null && item.bufferMin > 0 ? `+${item.bufferMin}m` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </button>
            ))}
          </div>
        ) : null}
      </Field>
      <Field label={dict.appointments.notes}>
        <Textarea name="notes" defaultValue={defaults?.notes ?? ""} maxLength={500} />
      </Field>
      {state.error ? (
        <ConflictAlert
          error={state.error}
          conflict={state.conflict}
          dict={dict}
          onPickWorker={(pickedId) => setWorkerId(pickedId)}
        />
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? dict.common.loading : dict.appointments.save}
      </Button>
    </form>
  );
}

function toZonedDateAndTime(iso: string, timezone: string): { date: string; time: string } {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return { date: "", time: "09:00" };
  const parts = zonedParts(parsed, timezone);
  return {
    date: `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`,
    time: `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`,
  };
}

function minutesBetween(startsAt: string, endsAt: string) {
  const minutes = Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60_000);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 30;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
