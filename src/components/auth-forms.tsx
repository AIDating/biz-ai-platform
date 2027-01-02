"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, signupAction, type AuthState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { legalUi } from "@/i18n/legal-copy";
import type { Locale } from "@/i18n";
import type { Dictionary } from "@/i18n/ro";
import { LEGAL_PATHS } from "@/lib/legal";

const empty: AuthState = { error: "" };

export function LoginForm({ dict }: { dict: Dictionary }) {
  const [state, action, pending] = useActionState(loginAction, empty);
  return (
    <form action={action} className="space-y-4">
      <Field label={dict.auth.email}>
        {/* type=text so Unicode demo emails (ă) are accepted; browsers reject many IDN addresses in type=email */}
        <Input name="email" type="text" inputMode="email" autoComplete="email" required />
      </Field>
      <Field label={dict.auth.password}>
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" variant="brass" className="w-full" disabled={pending}>
        {pending ? dict.auth.working : dict.auth.submitLogin}
      </Button>
    </form>
  );
}

export function SignupForm({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const [state, action, pending] = useActionState(signupAction, empty);
  const legal = legalUi(locale);
  return (
    <form action={action} className="space-y-4">
      <Field label={dict.auth.name}>
        <Input name="name" autoComplete="name" required minLength={2} maxLength={80} />
      </Field>
      <Field label={dict.auth.business}>
        <Input name="businessName" required minLength={2} maxLength={80} />
      </Field>
      <Field label={dict.auth.email}>
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label={dict.auth.password} hint={dict.auth.passwordHint}>
        <Input name="password" type="password" autoComplete="new-password" required minLength={8} />
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{dict.auth.businessTypeLabel}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <BusinessTypeOption
            value="products"
            title={dict.auth.businessTypeProducts}
            hint={dict.auth.businessTypeProductsHint}
          />
          <BusinessTypeOption
            value="services"
            title={dict.auth.businessTypeServices}
            hint={dict.auth.businessTypeServicesHint}
          />
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-start gap-2 text-sm text-[#c5cddd]">
        <input type="checkbox" name="acceptLegal" value="on" required className="mt-1 accent-[#e10600]" />
        <span>
          {legal.signupAcceptBefore}{" "}
          <Link href={LEGAL_PATHS.terms} className="text-white underline">
            {legal.terms}
          </Link>{" "}
          {legal.signupAcceptAnd}{" "}
          <Link href={LEGAL_PATHS.privacy} className="text-white underline">
            {legal.privacy}
          </Link>
          {legal.signupAcceptAfter}
        </span>
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" variant="brass" className="w-full" disabled={pending}>
        {pending ? dict.auth.working : dict.auth.submitSignup}
      </Button>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function BusinessTypeOption({ value, title, hint }: { value: "products" | "services"; title: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-white/12 bg-white/[0.04] p-3 text-sm text-white has-[:checked]:border-[#e10600] has-[:checked]:bg-[rgba(225,6,0,0.14)]">
      <input type="radio" name="businessType" value={value} required className="mt-1 accent-[#e10600]" />
      <span className="min-w-0">
        <span className="block font-medium">{title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}
