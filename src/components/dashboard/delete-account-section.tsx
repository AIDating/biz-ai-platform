"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type DeleteAccountCopy = {
  kicker: string;
  title: string;
  anytime: string;
  billingStopped: string;
  dataDeleted: string;
  trigger: string;
  password: string;
  confirmCheckbox: string;
  cancel: string;
  confirm: string;
  working: string;
  invalidPassword: string;
  billingFailed: string;
  failed: string;
  rateLimited: string;
  demoProtected: string;
};

export function DeleteAccountSection({ copy }: { copy: DeleteAccountCopy }) {
  const passwordId = useId();
  const confirmId = useId();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function resetForm() {
    setOpen(false);
    setPassword("");
    setConfirmed(false);
    setPending(false);
    setError("");
  }

  async function onConfirm() {
    if (!password || !confirmed || pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirm: true }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string; ok?: boolean } | null;
      if (response.ok && payload?.ok) {
        window.location.assign("/login?accountDeleted=1");
        return;
      }
      if (payload?.error === "invalid_password") setError(copy.invalidPassword);
      else if (payload?.error === "billing_cancel_failed") setError(copy.billingFailed);
      else if (payload?.error === "rate_limited") setError(copy.rateLimited);
      else if (payload?.error === "demo_account_protected") setError(copy.demoProtected);
      else setError(copy.failed);
    } catch {
      setError(copy.failed);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="cc-glass min-w-0 rounded-2xl border-t-2 border-t-[#E10600] p-5">
      <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">{copy.kicker}</p>
      <h2 className="mt-2 font-display text-2xl break-words">{copy.title}</h2>
      <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
        <li className="break-words">{copy.anytime}</li>
        <li className="break-words">{copy.billingStopped}</li>
        <li className="break-words">{copy.dataDeleted}</li>
      </ul>

      {open ? (
        <form
          className="mt-5 min-w-0 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void onConfirm();
          }}
        >
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor={passwordId}>{copy.password}</Label>
            <Input
              id={passwordId}
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={200}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <label htmlFor={confirmId} className="flex min-w-0 items-start gap-3 text-sm text-white">
            <input
              id={confirmId}
              type="checkbox"
              className="mt-1 h-4 w-4 shrink-0 accent-[#e10600]"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span className="min-w-0 break-words">{copy.confirmCheckbox}</span>
          </label>
          {error ? <p className="break-words text-sm text-[#ff8a84]">{error}</p> : null}
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={resetForm} disabled={pending}>
              {copy.cancel}
            </Button>
            <Button
              type="submit"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={pending || !password || !confirmed}
            >
              {pending ? copy.working : copy.confirm}
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="destructive" className="mt-5 w-full sm:w-auto" onClick={() => setOpen(true)}>
          {copy.trigger}
        </Button>
      )}
    </section>
  );
}
