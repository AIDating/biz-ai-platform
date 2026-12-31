"use client";

import type { Dictionary } from "@/i18n/ro";
import type { ConflictDetails } from "@/lib/appointments";

export function ConflictAlert({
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
