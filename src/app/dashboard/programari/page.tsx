import { Suspense } from "react";
import { CalendarBoard } from "@/components/calendar-board";
import { getDictionary, getLocale } from "@/i18n";
import { formatFxLine } from "@/lib/fx";
import { buildWeek } from "@/lib/calendar";
import { loadDayCalendar } from "@/lib/calendar-day";
import { loadTodayBoard } from "@/lib/today";
import { loadBlockedClients } from "@/lib/clients";
import { requireUser } from "@/lib/auth";
import { addZonedDays, dayKey, parseDayKey } from "@/lib/time";

export const instant = false;

type Search = { week?: string; day?: string; view?: string };

export default function AppointmentsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <Appointments searchParams={searchParams} />
    </Suspense>
  );
}

function parseView(value: string | undefined): "day" | "week" | "today" {
  if (value === "day" || value === "today") return value;
  return "week";
}

async function Appointments({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const [dict, locale, params] = await Promise.all([getDictionary(), getLocale(), searchParams]);
  const view = parseView(params.view);
  const weekParam = params.day || params.week;
  const week = await buildWeek(user.tenantId, weekParam, locale);
  if (!week) return null;
  const selectedDay = params.day || week.days.find((day) => day.isToday)?.date || week.weekStart;
  const dayCalendar =
    view === "day" ? await loadDayCalendar(user.tenantId, selectedDay, locale, dict.appointments.workerUnassigned) : null;
  const todayBoard = view === "today" ? await loadTodayBoard(user.tenantId, locale) : null;
  const blockedClients = (await loadBlockedClients(user.tenantId)).map((row) => ({
    clientKey: row.clientKey,
    phone: row.phone,
    email: row.email,
    isBlocked: row.isBlocked,
  }));
  const hasSlots = week.days.some(
    (day) => day.slots.length > 0 || day.stays.length > 0 || day.continuations.length > 0,
  );
  const timezone = week.timezone;
  const selectedDate = parseDayKey(selectedDay, timezone);
  const prevDay = selectedDate ? dayKey(addZonedDays(selectedDate, -1, timezone), timezone) : selectedDay;
  const nextDay = selectedDate ? dayKey(addZonedDays(selectedDate, 1, timezone), timezone) : selectedDay;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-4xl">{dict.appointments.title}</h1>
        <p className="mt-2 text-muted-foreground">{dict.appointments.subtitle}</p>
      </div>
      {view === "week" && !hasSlots ? <p className="text-sm text-muted-foreground">{dict.appointments.emptyWeek}</p> : null}
      {week.services.some((service) => service.priceLabel) ? (
        <p className="text-sm text-muted-foreground">{formatFxLine(week.fx, locale, dict.fx)}</p>
      ) : null}
      <CalendarBoard
        view={view}
        days={week.days}
        released={view === "day" && dayCalendar ? dayCalendar.released : week.released}
        prevWeek={week.prevWeek}
        nextWeek={week.nextWeek}
        weekStart={week.weekStart}
        selectedDay={dayCalendar?.date ?? selectedDay}
        prevDay={dayCalendar?.prevDay ?? prevDay}
        nextDay={dayCalendar?.nextDay ?? nextDay}
        dayCalendar={dayCalendar}
        todayBoard={todayBoard}
        timezone={week.timezone}
        slotMinutes={week.slotMinutes}
        defaultBufferMinutes={week.defaultBufferMinutes}
        services={week.services}
        workers={week.workers}
        locale={locale}
        dict={dict}
        blockedClients={blockedClients}
      />
    </div>
  );
}