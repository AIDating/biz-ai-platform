"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { rescheduleAppointmentAction, type ActionState } from "@/app/dashboard/actions";
import { AppointmentBlock } from "@/components/appointment-block";
import { ConflictAlert } from "@/components/calendar-conflict";
import type { Dictionary } from "@/i18n/ro";
import type { ConflictDetails } from "@/lib/appointments";
import type { CalendarAppointment } from "@/lib/calendar";
import {
  axisHeightPx,
  axisOffsetPct,
  dropMinuteFromPointer,
  minutesFromPointerOffset,
  wallTimeOnDay,
  type DayCalendar,
  type PositionedAppointment,
} from "@/lib/calendar-day";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/time";

const SLOT_PX = 68;

type DragState = {
  appointment: PositionedAppointment;
  pointerId: number;
  originX: number;
  originY: number;
  grabOffsetY: number;
  moved: boolean;
};

export function CalendarDayView({
  day,
  locale,
  dict,
  onOpen,
  onCreateAt,
}: {
  day: DayCalendar;
  locale: "ro" | "en";
  dict: Dictionary;
  onOpen: (appointment: CalendarAppointment) => void;
  onCreateAt: (startsAt: string, workerId: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hover, setHover] = useState<{ workerId: string | null; minute: number } | null>(null);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState<ConflictDetails | undefined>();
  const [retry, setRetry] = useState<{ id: string; startsAt: string; workerId: string } | null>(null);
  const suppressClickRef = useRef(false);

  const axisHeight = axisHeightPx(day.axisStartMin, day.axisEndMin, day.slotMinutes, SLOT_PX);

  const submitReschedule = useCallback(
    (id: string, startsAt: string, workerId: string | null) => {
      const formData = new FormData();
      formData.set("id", id);
      formData.set("startsAt", startsAt);
      formData.set("workerId", workerId ?? "");
      startTransition(async () => {
        const result: ActionState = await rescheduleAppointmentAction({ ok: false, error: "" }, formData);
        if (!result.ok) {
          setError(result.error);
          setConflict(result.conflict);
          setRetry({ id, startsAt, workerId: workerId ?? "" });
          return;
        }
        setError("");
        setConflict(undefined);
        setRetry(null);
        router.refresh();
      });
    },
    [router],
  );

  const dropAt = useCallback(
    (clientX: number, clientY: number, appointment: PositionedAppointment, grabOffsetY: number) => {
      const columnEl = document.elementFromPoint(clientX, clientY)?.closest("[data-day-column]") as HTMLElement | null;
      if (!columnEl) return;
      const workerAttr = columnEl.dataset.workerId ?? "";
      const workerId = workerAttr === "" ? null : workerAttr;
      const rect = columnEl.getBoundingClientRect();
      const minute = dropMinuteFromPointer({
        pointerOffsetY: clientY - rect.top,
        grabOffsetY,
        height: rect.height,
        axisStartMin: day.axisStartMin,
        axisEndMin: day.axisEndMin,
        slotMinutes: day.slotMinutes,
      });
      const startsAt = wallTimeOnDay(day.date, minute, day.timezone);
      if (!startsAt) return;
      const sameTime = new Date(appointment.startsAt).getTime() === startsAt.getTime();
      const sameWorker = (appointment.workerId ?? null) === workerId;
      if (sameTime && sameWorker) return;
      submitReschedule(appointment.id, startsAt.toISOString(), workerId);
    },
    [day.axisEndMin, day.axisStartMin, day.date, day.slotMinutes, day.timezone, submitReschedule],
  );

  useEffect(() => {
    if (!drag) return;
    const current = drag;
    let moved = current.moved;
    function onMove(event: PointerEvent) {
      if (event.pointerId !== current.pointerId) return;
      if (!moved && Math.hypot(event.clientX - current.originX, event.clientY - current.originY) > 6) {
        moved = true;
        setDrag({ ...current, moved: true });
      }
      const columnEl = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-day-column]") as
        | HTMLElement
        | null;
      if (!columnEl) return;
      const workerAttr = columnEl.dataset.workerId ?? "";
      const rect = columnEl.getBoundingClientRect();
      const minute = dropMinuteFromPointer({
        pointerOffsetY: event.clientY - rect.top,
        grabOffsetY: current.grabOffsetY,
        height: rect.height,
        axisStartMin: day.axisStartMin,
        axisEndMin: day.axisEndMin,
        slotMinutes: day.slotMinutes,
      });
      setHover({ workerId: workerAttr === "" ? null : workerAttr, minute });
    }
    function onUp(event: PointerEvent) {
      if (event.pointerId !== current.pointerId) return;
      if (moved) {
        suppressClickRef.current = true;
        dropAt(event.clientX, event.clientY, current.appointment, current.grabOffsetY);
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
      setDrag(null);
      setHover(null);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [drag, dropAt, day.axisEndMin, day.axisStartMin, day.slotMinutes]);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{dict.appointments.dayHint}</p>
      {error ? (
        <ConflictAlert
          error={error}
          conflict={conflict}
          dict={dict}
          onPickWorker={(workerId) => {
            if (!retry) return;
            submitReschedule(retry.id, retry.startsAt, workerId);
          }}
        />
      ) : null}
      {day.stays.length > 0 ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {day.stays.map((stay) => (
            <AppointmentBlock
              key={stay.id}
              appointment={stay}
              timeLabel={stay.stayLabel}
              dict={dict}
              continues={stay.continues}
              onClick={() => onOpen(stay)}
            />
          ))}
        </div>
      ) : null}
      {day.closed && day.columns.every((column) => column.appointments.length === 0) && day.stays.length === 0 ? (
        <p className="text-sm text-muted-foreground">{dict.appointments.closed}</p>
      ) : (
        <div className="cc-glass overflow-x-auto rounded-3xl p-3">
          <div
            className="grid min-w-[40rem]"
            style={{ gridTemplateColumns: `4.5rem repeat(${day.columns.length}, minmax(9rem, 1fr))` }}
          >
            <div className="sticky left-0 z-10 bg-transparent" />
            {day.columns.map((column) => (
              <div
                key={column.workerId ?? "unassigned"}
                className="border-b border-white/10 px-2 pb-2 text-center text-xs font-medium"
              >
                {column.name}
              </div>
            ))}
            <div className="relative" style={{ height: axisHeight }}>
              {day.ticks.map((tick) => (
                <div
                  key={tick.minute}
                  className="absolute right-2 text-[11px] text-muted-foreground"
                  style={{ top: `${axisOffsetPct(tick.minute, day.axisStartMin, day.axisEndMin)}%` }}
                >
                  {tick.label}
                </div>
              ))}
            </div>
            {day.columns.map((column) => (
              <div
                key={column.workerId ?? "unassigned"}
                data-day-column
                data-worker-id={column.workerId ?? ""}
                className={cn(
                  "relative border-l border-white/10",
                  hover && hover.workerId === column.workerId && "bg-white/[0.04]",
                )}
                style={{ height: axisHeight }}
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest("button")) return;
                  if (suppressClickRef.current) return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  const minute = minutesFromPointerOffset(
                    event.clientY - rect.top,
                    rect.height,
                    day.axisStartMin,
                    day.axisEndMin,
                    day.slotMinutes,
                  );
                  const startsAt = wallTimeOnDay(day.date, minute, day.timezone);
                  if (startsAt) onCreateAt(startsAt.toISOString(), column.workerId);
                }}
              >
                {day.ticks.map((tick) => (
                  <div
                    key={tick.minute}
                    className="pointer-events-none absolute inset-x-0 border-t border-white/8"
                    style={{ top: `${axisOffsetPct(tick.minute, day.axisStartMin, day.axisEndMin)}%` }}
                  />
                ))}
                {hover && hover.workerId === column.workerId ? (
                  <div
                    className="pointer-events-none absolute inset-x-1 rounded-lg border border-dashed border-[#e10600]/70 bg-[#e10600]/10"
                    style={{
                      top: `${axisOffsetPct(hover.minute, day.axisStartMin, day.axisEndMin)}%`,
                      height: `${(day.slotMinutes / Math.max(1, day.axisEndMin - day.axisStartMin)) * 100}%`,
                    }}
                  />
                ) : null}
                {column.appointments.map((appointment) => (
                  <div
                    key={appointment.id}
                    className="absolute inset-x-1 z-10"
                    style={{ top: `${appointment.topPct}%`, height: `${appointment.heightPct}%` }}
                  >
                    <AppointmentBlock
                      appointment={appointment}
                      timeLabel={formatTime(new Date(appointment.startsAt), day.timezone, locale)}
                      dict={dict}
                      compact
                      dense
                      dragging={drag?.appointment.id === appointment.id || pending}
                      className="h-full overflow-hidden touch-manipulation"
                      onClick={() => {
                        if (suppressClickRef.current) return;
                        onOpen(appointment);
                      }}
                      onPointerDown={(event) => {
                        if (event.pointerType === "touch") return;
                        event.preventDefault();
                        const block = event.currentTarget.getBoundingClientRect();
                        setDrag({
                          appointment,
                          pointerId: event.pointerId,
                          originX: event.clientX,
                          originY: event.clientY,
                          grabOffsetY: event.clientY - block.top,
                          moved: false,
                        });
                      }}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
