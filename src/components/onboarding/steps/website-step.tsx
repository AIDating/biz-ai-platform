"use client";

import { CopyButton } from "@/components/copy-button";
import { ErrorLine, Field, TextControl } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";
import type { WebsitePlacement } from "@/lib/onboarding/types";

export function WebsiteStep({
  data,
  errors,
  copy,
  onPatch,
  snippet,
}: StepProps & { snippet: string }) {
  const website = data.website;
  const premium = data.plan.planId === "premium";
  function patch(partial: Partial<typeof website>) {
    onPatch("website", { ...website, ...partial });
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{premium ? copy.website.premiumNote : copy.website.businessNote}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex items-center gap-2 border border-[#dedede] p-3 text-sm has-[:checked]:border-[#e10600]">
          <input type="radio" name="has-website" checked={website.hasWebsite === true} onChange={() => patch({ hasWebsite: true })} />
          {copy.website.hasSite}
        </label>
        <label className="flex items-center gap-2 border border-[#dedede] p-3 text-sm has-[:checked]:border-[#e10600]">
          <input
            type="radio"
            name="has-website"
            checked={website.hasWebsite === false}
            onChange={() => patch({ hasWebsite: false, websiteUrl: "" })}
          />
          {copy.website.noSite}
        </label>
      </div>
      <ErrorLine code={errors.hasWebsite} errors={copy.errors} />
      {website.hasWebsite ? (
        <Field label={copy.website.url}>
          <TextControl
            value={website.websiteUrl}
            placeholder="https://"
            onChange={(event) => patch({ websiteUrl: event.target.value })}
          />
          <ErrorLine code={errors.websiteUrl} errors={copy.errors} />
        </Field>
      ) : null}
      <Field label={copy.website.placement}>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["footer", "header", "later"] as const).map((placement: WebsitePlacement) => (
            <label key={placement} className="flex items-center gap-2 border border-[#dedede] p-3 text-sm has-[:checked]:border-[#e10600]">
              <input
                type="radio"
                name="placement"
                checked={website.placement === placement}
                onChange={() => patch({ placement })}
              />
              {copy.website[placement]}
            </label>
          ))}
        </div>
      </Field>
      {premium ? (
        <div>
          <pre className="overflow-x-auto border border-[#ececec] bg-[#fafafa] p-4 text-sm shadow-[inset_0_2px_0_#E10600]">{snippet}</pre>
          <div className="mt-3">
            <CopyButton value={snippet} label={copy.website.copy} copiedLabel={copy.website.copied} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
