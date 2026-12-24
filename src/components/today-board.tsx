"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  setAppointmentPaymentStatusAction,
  setAppointmentStatusAction,
  type ActionState,
} from "@/app/dashboard/actions";
import { PaymentPill, StatusPill } from "@/components/appointment-block";
import { ConflictAlert } from "@/components/calendar-conflict";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/i18n/ro";
import { togglePaymentStatus } from "@/lib/appointments";
import type { TodayBoard, TodayBoardItem } from "@/lib/today";

const initial: ActionState = { ok: false, error: "" };

export function TodayBoardPanel({
  board,
  dict,
  premium,
  calendarHref = "/dashboard/programari?view=today",
}: {
  board: TodayBoard | null;
  dict: Dictionary;
  premium: boolean;
  calendarHref?: string;
}) {
  return (
    <section className="cc-glass space-y-5 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">
            {dict.dash.todayKicker}
          </p>
          <h2 className="font-display text-2xl">{dict.dash.todayTitle}</h2>
        </div>
        {premium ? (
          <Button asChild variant="ghost" size="sm">
            <Link href={calendarHref}>{dict.dash.seeCalendar}</Link>
          </Button>
        ) : null}
      </div>
      {!premium ? <p className="text-sm text-muted-foreground">{dict.dash.lockedPremium}</p> : null}
      {premium && board ? <TodayBoardBody board={board} dict={dict} /> : null}
      {premium && !board ? <p className="text-sm text-muted-foreground">{dict.dash.emptyToday}</p> : null}
    </section>
  );
}

function TodayBoardBody({ board, dict }: { board: TodayBoard; dict: Dictionary }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <TodayList
        title={dict.dash.todayTimeline}
        empty={dict.dash.emptyToday}
        items={board.timeline}
        dict={dict}
      />
      <div className="space-y-4">
        <TodayList
          title={dict.dash.todayArrivals}
          empty={dict.dash.emptyArrivals}
          items={board.arrivals}
          dict={dict}
        />
        <TodayList
          title={dict.dash.todayUnconfirmed}
          empty={dict.dash.emptyUnconfirmed}
          items={board.unconfirmed}
          dict={dict}
        />
        <TodayList
          title={dict.dash.todayUnpaid}
          empty={dict.dash.emptyUnpaid}
          items={board.unpaid}
          dict={dict}
        />
      </div>
    </div>
  );
}

function TodayList({
  title,
  empty,
  items,
  dict,
}: {
  title: string;
  empty: string;
  items: TodayBoardItem[];
  dict: Dictionary;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {items.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : null}
      <ul className="space-y-2">
        {items.map((item) => (
          <TodayRow key={`${title}-${item.id}`} item={item} dict={dict} />
        ))}
      </ul>
    </div>
  );
}

function TodayRow({ item, dict }: { item: TodayBoardItem; dict: Dictionary }) {
  const nextStatus = nextReceptionStatus(item.status);
  return (
    <li className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{item.clientName}</p>
          <p className="text-xs text-muted-foreground">
            {item.stayLabel || item.whenLabel || item.timeLabel}
            {item.service ? ` · ${item.service}` : ""}
            {` · ${item.workerName || dict.appointments.workerUnassigned}`}
            {item.bufferMinutes > 0
              ? ` · ${dict.appointments.bufferBadge.replace("{minutes}", String(item.bufferMinutes))}`
              : ""}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <StatusPill status={item.status} label={dict.status[item.status]} />
            <PaymentPill paid={item.paymentStatus === "paid"} label={dict.paymentStatus[item.paymentStatus]} />
            {item.clientBlocked ? (
              <span className="rounded bg-[#e10600] px-1.5 py-0.5 text-[10px] font-medium text-white">
                {dict.appointments.blockedBadge}
              </span>
            ) : null}
          </div>
          {item.clientBlocked ? (
            <p className="mt-1 text-xs text-[#ffb4b0]">{dict.appointments.blockedBanner}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {nextStatus ? <StatusAction id={item.id} status={nextStatus} label={actionLabel(nextStatus, dict)} dict={dict} /> : null}
          <PaymentAction item={item} dict={dict} />
        </div>
      </div>
    </li>
  );
}

function nextReceptionStatus(status: TodayBoardItem["status"]): TodayBoardItem["status"] | null {
  if (status === "booked") return "confirmed";
  if (status === "confirmed") return "in_progress";
  if (status === "in_progress") return "completed";
  return null;
}

function actionLabel(status: TodayBoardItem["status"], dict: Dictionary) {
  if (status === "confirmed") return dict.dash.confirmAppointment;
  if (status === "in_progress") return dict.dash.startAppointment;
  if (status === "completed") return dict.dash.completeAppointment;
  return dict.status[status];
}

function StatusAction({
  id,
  status,
  label,
  dict,
}: {
  id: string;
  status: TodayBoardItem["status"];
  label: string;
  dict: Dictionary;
}) {
  const [state, formAction, pending] = useActionState(setAppointmentStatusAction, initial);
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <Button type="submit" size="sm" disabled={pending}>
        {label}
      </Button>
      {state.error ? <ConflictAlert error={state.error} conflict={state.conflict} dict={dict} /> : null}
    </form>
  );
}

function PaymentAction({ item, dict }: { item: TodayBoardItem; dict: Dictionary }) {
  const [state, formAction, pending] = useActionState(setAppointmentPaymentStatusAction, initial);
  const nextPayment = togglePaymentStatus(item.paymentStatus);
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="paymentStatus" value={nextPayment} />
      <Button type="submit" size="sm" variant={nextPayment === "paid" ? "secondary" : "outline"} disabled={pending}>
        {nextPayment === "paid" ? dict.appointments.markPaid : dict.appointments.markUnpaid}
      </Button>
      {state.error ? <span className="text-xs text-destructive">{state.error}</span> : null}
    </form>
  );
}
