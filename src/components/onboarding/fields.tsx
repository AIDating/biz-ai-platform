"use client";

import type { Dictionary } from "@/i18n/ro";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function ErrorLine({
  code,
  errors,
}: {
  code?: string;
  errors: Dictionary["onboarding"]["errors"];
}) {
  if (!code) return null;
  const known = errors[code as keyof typeof errors];
  return (
    <p role="alert" className="text-sm text-destructive">
      {known ?? errors.required}
    </p>
  );
}

export function TextControl(props: React.ComponentProps<typeof Input>) {
  return <Input {...props} />;
}

export const selectClass =
  "h-11 w-full rounded-md border border-input bg-[rgba(5,7,13,0.72)] px-3 text-sm text-foreground outline-none focus-visible:border-[#e10600] focus-visible:ring-1 focus-visible:ring-[#e10600]";

export const choiceClass =
  "flex cursor-pointer items-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] p-3 text-sm text-white has-[:checked]:border-[#e10600] has-[:checked]:bg-[rgba(225,6,0,0.14)]";

export const panelClass = "rounded-lg border border-white/12 bg-white/[0.03] p-3";
