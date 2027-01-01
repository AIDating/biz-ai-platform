import { CopyButton } from "@/components/copy-button";
import { ProviderAccountLink } from "@/components/channels/provider-account-link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Step = { title: string; body: string };

/**
 * Beginner steps for finding WhatsApp or Twilio keys, plus a one-click copy
 * of the webhook URL the owner pastes into Meta or the Twilio console.
 */
export function ChannelSetupGuide({
  title,
  intro,
  steps,
  webhookUrl,
  webhookLabel,
  webhookHint,
  copyLabel,
  copiedLabel,
  openHref,
  openLabel,
}: {
  title: string;
  intro: string;
  steps: readonly Step[];
  webhookUrl: string;
  webhookLabel: string;
  webhookHint: string;
  copyLabel: string;
  copiedLabel: string;
  openHref?: string;
  openLabel?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-2xl text-sm text-muted-foreground">{intro}</p>
          {openHref && openLabel ? <ProviderAccountLink href={openHref} label={openLabel} /> : null}
        </div>
        <ol className="space-y-3">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-3 text-sm">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-[#e10600] text-xs font-medium text-white">
                {index + 1}
              </span>
              <span>
                <span className="font-medium">{step.title}</span>
                <span className="mt-0.5 block text-muted-foreground">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border bg-muted/40 p-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{webhookLabel}</p>
            <p className="mt-1 break-all font-mono text-xs">{webhookUrl}</p>
            <p className="mt-1 text-xs text-muted-foreground">{webhookHint}</p>
          </div>
          <CopyButton value={webhookUrl} label={copyLabel} copiedLabel={copiedLabel} size="sm" />
        </div>
      </CardContent>
    </Card>
  );
}
