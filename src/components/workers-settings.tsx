"use client";

import { useActionState, useEffect, useState } from "react";
import {
  deleteWorkerAction,
  saveSlotPresetAction,
  saveWorkerAction,
  type ActionState,
} from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Dictionary } from "@/i18n/ro";
import { formatSlotPreset } from "@/lib/stay";
import { minutesToTimeInput } from "@/lib/time";
import { WORKER_ROLES, workerDisplayName, workerRoleEditorState, workerRoleLabel, type WorkerRole } from "@/lib/booking-plan";
import type { WorkerRow } from "@/lib/workers";

const initialState: ActionState = { ok: false, error: "" };

function minutesToInput(total: number) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function scheduleSummary(worker: WorkerRow, dict: Dictionary) {
  const open = worker.hours.filter((hour) => hour.enabled);
  if (open.length === 0) return dict.workers.dayOff;
  const days = open.map((hour) => dict.daysShort[hour.dayOfWeek] ?? "").join(", ");
  const starts = new Set(open.map((hour) => hour.startMin));
  const ends = new Set(open.map((hour) => hour.endMin));
  if (starts.size === 1 && ends.size === 1) {
    const [start] = [...starts];
    const [end] = [...ends];
    return `${days} · ${minutesToInput(start)}–${minutesToInput(end)}`;
  }
  return `${days} · ${dict.workers.hours.toLowerCase()}`;
}

export function WorkersSettings({
  dict,
  locale,
  workers,
  slotMinutes,
  slotPresets,
  defaultBufferMinutes,
  bufferPresets,
}: {
  dict: Dictionary;
  locale: "ro" | "en";
  workers: WorkerRow[];
  slotMinutes: number;
  slotPresets: readonly number[];
  defaultBufferMinutes: number;
  bufferPresets: readonly number[];
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [slotState, slotAction, slotPending] = useActionState(saveSlotPresetAction, initialState);

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">{dict.workers.title}</h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">{dict.workers.subtitle}</p>
          </div>
          <Button type="button" size="sm" onClick={() => setEditing(editing === "new" ? null : "new")}>
            {dict.workers.add}
          </Button>
        </div>

        {workers.length === 0 && editing !== "new" ? (
          <p className="mt-4 text-sm text-muted-foreground">{dict.workers.empty}</p>
        ) : null}

        <div className="mt-4 space-y-2">
          {workers.map((worker) =>
            editing === worker.id ? (
              <WorkerForm
                key={worker.id}
                dict={dict}
                worker={worker}
                onClose={() => setEditing(null)}
              />
            ) : (
              <div
                key={worker.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {workerDisplayName(worker, locale)}
                    <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                      {workerRoleLabel(worker.role, locale)}
                    </span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{scheduleSummary(worker, dict)}</p>
                </div>
                <div className="flex gap-1.5">
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditing(worker.id)}>
                    {dict.workers.edit}
                  </Button>
                  <form
                    action={deleteWorkerAction}
                    onSubmit={(event) => {
                      if (!window.confirm(dict.workers.confirmRemove)) event.preventDefault();
                    }}
                  >
                    <input type="hidden" name="workerId" value={worker.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      {dict.workers.remove}
                    </Button>
                  </form>
                </div>
              </div>
            ),
          )}
        </div>

        {editing === "new" ? (
          <div className="mt-3">
            <WorkerForm dict={dict} onClose={() => setEditing(null)} />
          </div>
        ) : null}
      </div>

      <div className="rounded-3xl border bg-card p-5 sm:p-6">
        <h2 className="text-lg font-medium">{dict.workers.slotTitle}</h2>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">{dict.workers.slotHint}</p>
        <form action={slotAction} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="slotMinutes">{dict.agent.slot}</Label>
              <select
                id="slotMinutes"
                name="slotMinutes"
                defaultValue={String(slotMinutes)}
                className="h-11 w-full rounded-xl border bg-card px-3 text-sm"
              >
                {slotPresets.map((preset) => (
                  <option key={preset} value={preset}>
                    {formatSlotPreset(preset, locale)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="defaultBufferMinutes">{dict.workers.bufferLabel}</Label>
              <select
                id="defaultBufferMinutes"
                name="defaultBufferMinutes"
                defaultValue={String(defaultBufferMinutes)}
                className="h-11 w-full rounded-xl border bg-card px-3 text-sm"
              >
                {bufferPresets.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes === 0
                      ? dict.workers.bufferNone
                      : dict.workers.bufferMinutes.replace("{minutes}", String(minutes))}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">{dict.workers.bufferHint}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={slotPending}>
              {slotPending ? dict.common.loading : dict.common.save}
            </Button>
            {slotState.ok ? <p className="text-sm text-muted-foreground">{dict.workers.schedulingSaved}</p> : null}
            {slotState.error ? <p className="text-sm text-destructive">{slotState.error}</p> : null}
          </div>
        </form>
      </div>
    </div>
  );
}

function WorkerForm({
  dict,
  worker,
  onClose,
}: {
  dict: Dictionary;
  worker?: WorkerRow;
  onClose: () => void;
}) {
  const [state, formAction, pending] = useActionState(saveWorkerAction, initialState);
  const [name, setName] = useState(worker?.customName ?? "");
  const initialRole = workerRoleEditorState(worker?.role);
  const [role, setRole] = useState<WorkerRole>(initialRole.role);
  const [customRole, setCustomRole] = useState(initialRole.custom);

  useEffect(() => {
    if (state.ok) onClose();
  }, [state.ok, onClose]);

  const hours = worker?.hours ?? [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    dayOfWeek: day,
    enabled: day >= 1 && day <= 5,
    startMin: 9 * 60,
    endMin: 17 * 60,
  }));

  return (
    <form action={formAction} className="space-y-4 rounded-2xl border bg-muted/40 p-4">
      {worker ? <input type="hidden" name="workerId" value={worker.id} /> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="worker-name">{dict.workers.name}</Label>
          <Input
            id="worker-name"
            name="customName"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            placeholder={dict.workers.namePlaceholder}
          />
          <p className="text-xs text-muted-foreground">{dict.workers.nameHint}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="worker-role">{dict.workers.role}</Label>
          <select
            id="worker-role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as WorkerRole)}
            className="h-11 w-full rounded-xl border bg-card px-3 text-sm"
          >
            {WORKER_ROLES.map((key) => (
              <option key={key} value={key}>
                {dict.workers.roles[key]}
              </option>
            ))}
          </select>
        </div>
        {role === "other" ? (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="worker-custom-role">{dict.workers.customRole}</Label>
            <Input
              id="worker-custom-role"
              name="customRole"
              value={customRole}
              onChange={(event) => setCustomRole(event.target.value)}
              maxLength={60}
              placeholder={dict.workers.customRolePlaceholder}
            />
            <p className="text-xs text-muted-foreground">{dict.workers.customRoleHint}</p>
          </div>
        ) : (
          <input type="hidden" name="customRole" value="" />
        )}
      </div>

      <div>
        <Label>{dict.workers.hours}</Label>
        <div className="mt-2 space-y-1.5">
          {hours.map((hour) => (
            <div key={hour.dayOfWeek} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[1fr_auto_auto]">
              <label className="col-span-2 flex items-center gap-2 text-sm sm:col-span-1">
                <input
                  type="checkbox"
                  name={`day-${hour.dayOfWeek}-enabled`}
                  defaultChecked={hour.enabled}
                  className="size-4 rounded border"
                />
                {dict.days[hour.dayOfWeek]}
              </label>
              <Input
                type="time"
                name={`day-${hour.dayOfWeek}-start`}
                defaultValue={minutesToInput(hour.startMin)}
                className="w-28"
                aria-label={`${dict.workers.from} ${dict.days[hour.dayOfWeek]}`}
              />
              <Input
                type="time"
                name={`day-${hour.dayOfWeek}-end`}
                defaultValue={minutesToTimeInput(hour.endMin)}
                className="w-28"
                aria-label={`${dict.workers.to} ${dict.days[hour.dayOfWeek]}`}
              />
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {dict.workers.dayOff}: {dict.workers.from.toLowerCase()} → {dict.workers.to.toLowerCase()}
        </p>
      </div>

      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? dict.common.loading : dict.workers.save}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          {dict.workers.cancel}
        </Button>
        {state.ok ? <p className="self-center text-sm text-muted-foreground">{dict.workers.slotSaved}</p> : null}
      </div>
    </form>
  );
}
