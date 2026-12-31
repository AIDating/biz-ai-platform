"use client";

import type { Dictionary } from "@/i18n/ro";
import {
  appointmentBlockColors,
  type AppointmentPaymentStatus,
  type AppointmentStatus,
} from "@/lib/appointments";
import type { CalendarAppointment } from "@/lib/calendar";
import { cn } from "@/lib/cn";

export function StatusPill({ status, label }: { status: AppointmentStatus; label: string }) {
  const colors = appointmentBlockColors({ status });
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium leading-none",
        colors.pillClass,
      )}
    >
      {label}
    </span>
  );
}

export function PaymentPill({ paid, label }: { paid: boolean; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium leading-none",
        paid
          ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
          : "bg-white/12 text-slate-200 ring-1 ring-white/20",
      )}
    >
      {label}
    </span>
  );
}

export function AppointmentBlock({
  appointment,
  timeLabel,
  dict,
  compact = false,
  dense = false,
  continues = false,
  dragging = false,
  className,
  style,
  onClick,
  draggable = false,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onPointerDown,
}: {
  appointment: CalendarAppointment;
  timeLabel: string;
  dict: Dictionary;
  compact?: boolean;
  dense?: boolean;
  continues?: boolean;
  dragging?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  draggable?: boolean;
  onDragStart?: (event: React.DragEvent<HTMLButtonElement>) => void;
  onDragEnd?: (event: React.DragEvent<HTMLButtonElement>) => void;
  onDragOver?: (event: React.DragEvent<HTMLButtonElement>) => void;
  onDrop?: (event: React.DragEvent<HTMLButtonElement>) => void;
  onPointerDown?: (event: React.PointerEvent<HTMLButtonElement>) => void;
}) {
  const colors = appointmentBlockColors({
    status: appointment.status,
    service: appointment.service,
  });
  const payment = appointment.paymentStatus as AppointmentPaymentStatus;

  return (
    <button
      type="button"
      draggable={draggable}
      onClick={onClick}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onPointerDown={onPointerDown}
      style={style}
      className={cn(
        "w-full rounded-2xl border border-l-4 text-left text-xs text-foreground transition hover:brightness-110",
        dense ? "px-2 py-1" : "px-2.5 py-2",
        colors.blockClass,
        colors.borderClass,
        dragging && "opacity-50",
        className,
      )}
    >
      {continues ? (
        <span className="block text-[0.7em] font-medium text-muted-foreground">{dict.appointments.continues}</span>
      ) : null}
      {appointment.stayLabel ? (
        <span className="block font-medium break-words">{appointment.stayLabel}</span>
      ) : (
        <span className="flex items-center justify-between gap-1">
          <span className="font-medium">{timeLabel}</span>
          <PaymentPill paid={payment === "paid"} label={dict.paymentStatus[payment]} />
        </span>
      )}
      <span className={cn("block truncate font-medium", dense ? "mt-0" : "mt-0.5")}>
        {appointment.clientName}
        {dense && appointment.service ? (
          <span className="font-normal text-muted-foreground"> · {appointment.service}</span>
        ) : null}
      </span>
      {appointment.service && !dense ? (
        <span className="block truncate text-[0.72em] text-muted-foreground">{appointment.service}</span>
      ) : null}
      {!compact && !dense ? (
        <span className="block truncate text-[0.7em] text-muted-foreground">
          {appointment.workerName || dict.appointments.workerUnassigned}
        </span>
      ) : null}
      <span className={cn("flex flex-wrap items-center gap-1", dense ? "mt-0.5" : "mt-1")}>
        <StatusPill status={appointment.status} label={dict.status[appointment.status]} />
        {appointment.stayLabel ? (
          <PaymentPill paid={payment === "paid"} label={dict.paymentStatus[payment]} />
        ) : null}
        {appointment.bufferMinutes > 0 ? (
          <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] text-muted-foreground">
            +{appointment.bufferMinutes}m
          </span>
        ) : null}
        {appointment.clientBlocked ? (
          <span className="rounded bg-[#e10600] px-1.5 py-0.5 text-[10px] font-medium text-white">
            {dict.appointments.blockedBadge}
          </span>
        ) : null}
      </span>
    </button>
  );
}
