"use client";

import { useActionState, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createAppointmentAction,
  rescheduleAppointmentAction,
  setAppointmentPaymentStatusAction,
  setAppointmentStatusAction,
  updateAppointmentAction,
  type ActionState,
} from "@/app/dashboard/actions";
import { AppointmentBlock, PaymentPill, StatusPill } from "@/components/appointment-block";
import { BlockedClientBanner } from "@/components/blocked-client-banner";
import { findBlockedClient, type BlockedIdentity } from "@/lib/client-identity";
import { CalendarDayView } from "@/components/calendar-day-view";
import { ConflictAlert } from "@/components/calendar-conflict";
import { TodayBoardPanel } from "@/components/today-board";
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
} from "@/lib/appointments";
import type { CalendarAppointment, CalendarDay, CalendarServiceOption } from "@/lib/calendar";
import type { DayCalendar } from "@/lib/calendar-day";
import { cn } from "@/lib/cn";
import { durationAfterServicePick } from "@/lib/service-duration";
import { bookingDurationChoices, formatDurationLabel } from "@/lib/stay";
import type { TodayBoard } from "@/lib/today";
import { formatDay, formatWhen, parseDayKey, zonedParts } from "@/lib/time";

const initial: ActionState = { ok: false, error: "" };

type CalendarView = "day" | "week" | "today";

type CreateDraft = {
  date: string;
  time: string;
  startsAt: string;
  durationMinutes: number;
  dayLabel: string;
  workerId: string;
};

export function CalendarBoard({
  view,
  days,
  released,
  prevWeek,
  nextWeek,
  weekStart,
  selectedDay,
  prevDay,
  nextDay,
  dayCalendar,
  todayBoard,
  timezone,
  slotMinutes,
  defaultBufferMinutes,
  services,
  workers,
  locale,
  dict,
  blockedClients = [],
}: {
  view: CalendarView;
  days: CalendarDay[];
  released: CalendarAppointment[];
  prevWeek: string;
  nextWeek: string;
  weekStart: string;
  selectedDay: string;
  prevDay: string;
  nextDay: string;
  dayCalendar: DayCalendar | null;
  todayBoard: TodayBoard | null;
  timezone: string;
  slotMinutes: number;
  defaultBufferMinutes: number;
  services: CalendarServiceOption[];
  workers: { id: string; name: string }[];
  locale: "ro" | "en";
  dict: Dictionary;
  blockedClients?: BlockedIdentity[];
}) {
  const router = useRouter();
  const [createDraft, setCreateDraft] = useState<CreateDraft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dropError, setDropError] = useState("");
  const [dropConflict, setDropConflict] = useState<ActionState["conflict"]>();
  const [dropRetry, setDropRetry] = useState<{ id: string; startsAt: string; workerId: string } | null>(null);
  const [pendingDrop, startDrop] = useTransition();

  const activeById = useMemo(() => {
    const map = new Map<string, CalendarAppointment>();
    for (const day of days) {
      for (const stay of day.stays) map.set(stay.id, stay);
      for (const continuation of day.continuations) map.set(continuation.id, continuation);
      for (const slot of day.slots) {
        if (slot.appointment) map.set(slot.appointment.id, slot.appointment);
      }
    }
    if (dayCalendar) {
      for (const stay of dayCalendar.stays) map.set(stay.id, stay);
      for (const column of dayCalendar.columns) {
        for (const appointment of column.appointments) map.set(appointment.id, appointment);
      }
    }
    return map;
  }, [days, dayCalendar]);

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
        workerId: "",
      });
      return;
    }
    setCreateDraft({
      date: today?.date ?? selectedDay ?? weekStart,
      time: "09:00",
      startsAt: "",
      durationMinutes: slotMinutes,
      dayLabel: today?.label ?? weekStart,
      workerId: "",
    });
  }

  function openCreateAt(startsAt: string, dayLabel: string, workerId: string | null = null) {
    const parts = toZonedDateAndTime(startsAt, timezone);
    setCreateDraft({
      date: parts.date,
      time: parts.time,
      startsAt,
      durationMinutes: slotMinutes,
      dayLabel,
      workerId: workerId ?? "",
    });
  }

  function reschedule(id: string, startsAt: string, workerId: string) {
    const formData = new FormData();
    formData.set("id", id);
    formData.set("startsAt", startsAt);
    formData.set("workerId", workerId);
    startDrop(async () => {
      const result = await rescheduleAppointmentAction({ ok: false, error: "" }, formData);
      if (!result.ok) {
        setDropError(result.error);
        setDropConflict(result.conflict);
        setDropRetry({ id, startsAt, workerId });
        return;
      }
      setDropError("");
      setDropConflict(undefined);
      setDropRetry(null);
      router.refresh();
    });
  }

  const dayHref = (day: string, nextView: CalendarView = view) =>
    `/dashboard/programari?view=${nextView}&day=${day}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant={view === "today" ? "default" : "outline"} size="sm">
            <Link href={dayHref(selectedDay, "today")}>{dict.appointments.viewToday}</Link>
          </Button>
          <Button asChild variant={view === "day" ? "default" : "outline"} size="sm">
            <Link href={dayHref(selectedDay, "day")}>{dict.appointments.viewDay}</Link>
          </Button>
          <Button asChild variant={view === "week" ? "default" : "outline"} size="sm">
            <Link href={dayHref(weekStart, "week")}>{dict.appointments.viewWeek}</Link>
          </Button>
          {view === "day" ? (
            <>
              <Button asChild variant="outline" size="sm">
                <Link href={dayHref(prevDay, "day")}>{dict.appointments.prevDay}</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/programari?view=day">{dict.appointments.viewToday}</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={dayHref(nextDay, "day")}>{dict.appointments.nextDay}</Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="outline" size="sm">
                <Link href={`/dashboard/programari?view=week&day=${prevWeek}`}>{dict.appointments.prev}</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/programari?view=week">{dict.appointments.thisWeek}</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={`/dashboard/programari?view=week&day=${nextWeek}`}>{dict.appointments.next}</Link>
              </Button>
            </>
          )}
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
          <span>{view === "day" ? selectedDay : weekStart}</span>
        </div>
      </div>

      {dropError ? (
        <ConflictAlert
          error={dropError}
          conflict={dropConflict}
          dict={dict}
          onPickWorker={(workerId) => {
            if (!dropRetry) return;
            reschedule(dropRetry.id, dropRetry.startsAt, workerId);
          }}
        />
      ) : null}

      {view === "today" ? (
        <TodayBoardPanel board={todayBoard} dict={dict} premium calendarHref="/dashboard/programari?view=day" />
      ) : null}

      {view === "day" && dayCalendar ? (
        <CalendarDayView
          day={dayCalendar}
          locale={locale}
          dict={dict}
          onOpen={(appointment) => setEditingId(appointment.id)}
          onCreateAt={(startsAt, workerId) => openCreateAt(startsAt, dayCalendar.label, workerId)}
        />
      ) : null}

      {view === "week" ? (
        <>
          <p className="text-sm text-muted-foreground">{dict.appointments.weekHint}</p>
          <div className="grid gap-3 lg:grid-cols-7">
            {days.map((day) => (
              <section
                key={day.date}
                className={cn("rounded-3xl border bg-card p-3", day.isToday && "border-[#e10600]")}
              >
                <h3 className="mb-2 text-sm font-medium capitalize">{day.label}</h3>
                {day.closed && day.slots.length === 0 && day.stays.length === 0 && day.continuations.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{dict.appointments.closed}</p>
                ) : null}
                <div className="space-y-1.5">
                  {day.stays.map((stay) => (
                    <AppointmentBlock
                      key={stay.id}
                      appointment={stay}
                      timeLabel={stay.stayLabel}
                      dict={dict}
                      continues={stay.continues}
                      onClick={() => setEditingId(stay.id)}
                    />
                  ))}
                  {day.continuations.map((continuation) => (
                    <AppointmentBlock
                      key={`continuation-${continuation.id}`}
                      appointment={continuation}
                      timeLabel={continuation.timeLabel}
                      dict={dict}
                      continues
                      draggable
                      dragging={pendingDrop}
                      onClick={() => setEditingId(continuation.id)}
                      onDragStart={(event) => {
                        event.dataTransfer.setData("text/appointment-id", continuation.id);
                        event.dataTransfer.setData("text/worker-id", continuation.workerId ?? "");
                        event.dataTransfer.effectAllowed = "move";
                      }}
                    />
                  ))}
                  {weekColumnRows(day).map((row) =>
                    row.appointment ? (
                      <AppointmentBlock
                        key={`${row.appointment.id}-${row.startsAt}`}
                        appointment={row.appointment}
                        timeLabel={row.timeLabel}
                        dict={dict}
                        draggable
                        dragging={pendingDrop}
                        onClick={() => setEditingId(row.appointment!.id)}
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/appointment-id", row.appointment!.id);
                          event.dataTransfer.setData("text/worker-id", row.appointment!.workerId ?? "");
                          event.dataTransfer.effectAllowed = "move";
                        }}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          const id = event.dataTransfer.getData("text/appointment-id");
                          const workerId = event.dataTransfer.getData("text/worker-id");
                          if (id && id !== row.appointment!.id) reschedule(id, row.startsAt, workerId);
                        }}
                      />
                    ) : row.covered ? (
                      <div
                        key={row.startsAt}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          const id = event.dataTransfer.getData("text/appointment-id");
                          const workerId = event.dataTransfer.getData("text/worker-id");
                          if (id) reschedule(id, row.startsAt, workerId);
                        }}
                        className="w-full rounded-2xl border border-dashed px-2 py-1 text-left text-xs text-muted-foreground opacity-80"
                      >
                        {row.timeLabel}
                      </div>
                    ) : (
                      <button
                        key={row.startsAt}
                        type="button"
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          const id = event.dataTransfer.getData("text/appointment-id");
                          const workerId = event.dataTransfer.getData("text/worker-id");
                          if (id) reschedule(id, row.startsAt, workerId);
                        }}
                        onClick={() => openCreateAt(row.startsAt, day.label)}
                        className="w-full rounded-2xl border border-dashed px-2 py-2 text-left text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                      >
                        {row.timeLabel}
                      </button>
                    ),
                  )}
                </div>
              </section>
            ))}
          </div>
        </>
      ) : null}

      {released.length > 0 && view !== "today" ? (
        <ReleasedAppointmentsList items={released} timezone={timezone} locale={locale} dict={dict} />
      ) : null}

      <Dialog open={Boolean(createDraft)} onOpenChange={(open) => !open && setCreateDraft(null)}>
        <DialogContent closeLabel={dict.common.close} className="max-h-[90vh] overflow-y-auto">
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
              initialWorkerId={createDraft.workerId}
              startsAt={createDraft.startsAt}
              durationMinutes={createDraft.durationMinutes}
              services={services}
              workers={workers}
              locale={locale}
              dict={dict}
              onScheduleChange={syncCreateSchedule}
              blockedClients={blockedClients}
              onDone={() => setCreateDraft(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditingId(null)}>
        <DialogContent closeLabel={dict.common.close} className="max-h-[90vh] overflow-y-auto">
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

              <StatusControls appointment={editing} dict={dict} onReleased={() => setEditingId(null)} />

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
                blockedClients={blockedClients}
                onDone={() => setEditingId(null)}
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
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
                className="inline-flex h-8 items-center rounded-md px-3 text-xs font-semibold"
              >
                <StatusPill status={status} label={dict.status[status]} />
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
      {state.error ? <ConflictAlert error={state.error} conflict={state.conflict} dict={dict} /> : null}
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
      {state.error ? <ConflictAlert error={state.error} conflict={state.conflict} dict={dict} /> : null}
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
                <PaymentPill paid={item.paymentStatus === "paid"} label={dict.paymentStatus[item.paymentStatus]} />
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

function BookingForm({
  mode,
  id,
  initialDate,
  initialTime,
  initialWorkerId = "",
  startsAt,
  durationMinutes,
  services,
  workers,
  locale,
  dict,
  defaults,
  onScheduleChange,
  blockedClients = [],
  onDone,
}: {
  mode: "create" | "edit";
  id?: string;
  initialDate: string;
  initialTime: string;
  initialWorkerId?: string;
  startsAt: string;
  durationMinutes: number;
  services: CalendarServiceOption[];
  workers: { id: string; name: string }[];
  locale: "ro" | "en";
  dict: Dictionary;
  defaults?: CalendarAppointment;
  onScheduleChange?: (date: string, time: string) => void;
  blockedClients?: BlockedIdentity[];
  onDone: () => void;
}) {
  const action = mode === "create" ? createAppointmentAction : updateAppointmentAction;
  const [state, formAction, pending] = useActionState(action, initial);
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const [service, setService] = useState(defaults?.service ?? "");
  const [duration, setDuration] = useState(String(durationMinutes));
  const [workerId, setWorkerId] = useState(defaults?.workerId ?? initialWorkerId);
  const [clientPhone, setClientPhone] = useState(defaults?.clientPhone ?? "");
  const [clientEmail, setClientEmail] = useState(defaults?.clientEmail ?? "");
  const blockedMatch = Boolean(
    defaults?.clientBlocked ||
      findBlockedClient(blockedClients, {
        phone: clientPhone,
        email: clientEmail,
        visitorId: defaults?.visitorId,
      }),
  );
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
          <Input type="date" name="startDate" value={date} required onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label={dict.appointments.time}>
          <Input type="time" name="startTime" value={time} required onChange={(event) => setTime(event.target.value)} />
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
      {blockedMatch ? <BlockedClientBanner message={dict.appointments.blockedBanner} /> : null}
      <Field label={dict.appointments.name}>
        <Input name="clientName" required defaultValue={defaults?.clientName ?? ""} maxLength={80} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={dict.appointments.phone}>
          <Input
            name="clientPhone"
            value={clientPhone}
            onChange={(event) => setClientPhone(event.target.value)}
            maxLength={40}
          />
        </Field>
        <Field label={dict.appointments.email}>
          <Input
            name="clientEmail"
            type="email"
            value={clientEmail}
            onChange={(event) => setClientEmail(event.target.value)}
            maxLength={120}
          />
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
                {[item.name, item.priceLabel, item.bufferMin != null && item.bufferMin > 0 ? `+${item.bufferMin}m` : ""]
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

function weekColumnRows(day: CalendarDay): {
  startsAt: string;
  timeLabel: string;
  appointment: CalendarAppointment | null;
  covered: boolean;
}[] {
  const appointmentByStart = new Map<string, CalendarAppointment>();
  const freeStarts = new Set<string>();
  for (const slot of day.slots) {
    if (slot.appointment) appointmentByStart.set(slot.startsAt, slot.appointment);
    else freeStarts.add(slot.startsAt);
  }
  const rows = new Map<
    string,
    { startsAt: string; timeLabel: string; appointment: CalendarAppointment | null; covered: boolean }
  >();
  for (const drop of day.dropSlots) {
    const appointment = appointmentByStart.get(drop.startsAt) ?? null;
    rows.set(drop.startsAt, {
      startsAt: drop.startsAt,
      timeLabel: drop.timeLabel,
      appointment,
      covered: !appointment && !freeStarts.has(drop.startsAt),
    });
  }
  for (const slot of day.slots) {
    if (rows.has(slot.startsAt)) continue;
    rows.set(slot.startsAt, {
      startsAt: slot.startsAt,
      timeLabel: slot.timeLabel,
      appointment: slot.appointment,
      covered: false,
    });
  }
  return [...rows.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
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
