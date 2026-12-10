"use client";

import { ErrorLine } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";
import { MARKETING_PLATFORMS, type MarketingPlatform } from "@/lib/marketing-platforms";

export function MarketingStep({ data, errors, copy, dict, onPatch }: StepProps) {
  const marketing = data.marketing;
  function toggle(platform: MarketingPlatform) {
    const platforms = marketing.platforms.includes(platform)
      ? marketing.platforms.filter((item) => item !== platform)
      : [...marketing.platforms, platform];
    onPatch("marketing", { ...marketing, platforms });
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{copy.marketing.hint}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex items-center gap-2 border border-[#dedede] p-3 text-sm has-[:checked]:border-[#e10600]">
          <input
            type="radio"
            name="marketing-choice"
            checked={marketing.choice === "now"}
            onChange={() => onPatch("marketing", { ...marketing, choice: "now" })}
          />
          {copy.marketing.now}
        </label>
        <label className="flex items-center gap-2 border border-[#dedede] p-3 text-sm has-[:checked]:border-[#e10600]">
          <input
            type="radio"
            name="marketing-choice"
            checked={marketing.choice === "later"}
            onChange={() => onPatch("marketing", { ...marketing, choice: "later", platforms: [] })}
          />
          {copy.marketing.later}
        </label>
      </div>
      {marketing.choice === "now" ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {MARKETING_PLATFORMS.map((platform) => (
            <label key={platform} className="flex items-center gap-2 border border-[#ececec] p-3 text-sm">
              <input type="checkbox" checked={marketing.platforms.includes(platform)} onChange={() => toggle(platform)} />
              {dict.status[platform]}
            </label>
          ))}
        </div>
      ) : null}
      <ErrorLine code={errors.choice ?? errors.platforms} errors={copy.errors} />
    </div>
  );
}
