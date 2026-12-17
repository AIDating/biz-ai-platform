"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

type TestResponse = {
  ok?: boolean;
  message?: string;
  elevenLabs?: { ok?: boolean; message?: string };
};

/**
 * Posts the current form, including unsaved secrets, to the tenant test route.
 * An empty secret field is omitted as an empty string so the server keeps the
 * saved key. The response is a sentence, never the key itself.
 */
export function ConnectionTestButton({
  formId,
  channel,
  testLabel,
  testingLabel,
  failedLabel,
  hint,
}: {
  formId: string;
  channel: "whatsapp" | "phone";
  testLabel: string;
  testingLabel: string;
  failedLabel: string;
  hint: string;
}) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string; extra?: string; extraOk?: boolean } | null>(
    null,
  );

  async function onClick() {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    const data = new FormData(form);
    const body =
      channel === "whatsapp"
        ? {
            phoneNumberId: String(data.get("phoneNumberId") ?? ""),
            accessToken: String(data.get("accessToken") ?? ""),
          }
        : {
            accountSid: String(data.get("accountSid") ?? ""),
            authToken: String(data.get("authToken") ?? ""),
            phoneNumber: String(data.get("phoneNumber") ?? ""),
            elevenLabsApiKey: String(data.get("elevenLabsApiKey") ?? ""),
            elevenLabsVoiceId: String(data.get("elevenLabsVoiceId") ?? ""),
            clearElevenLabsApiKey: data.get("clearElevenLabsApiKey") === "on",
          };
    setPending(true);
    try {
      const response = await fetch(`/api/dashboard/channels/${channel}/test`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await response.json()) as TestResponse;
      setResult({
        ok: response.ok && Boolean(json.ok),
        message: json.message || failedLabel,
        extra: json.elevenLabs?.message,
        extraOk: json.elevenLabs?.ok,
      });
    } catch {
      setResult({ ok: false, message: failedLabel });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" onClick={onClick} disabled={pending}>
        {pending ? testingLabel : testLabel}
      </Button>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {result ? (
        <div aria-live="polite" className="space-y-1">
          <p className={result.ok ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>{result.message}</p>
          {result.extra ? (
            <p className={result.extraOk ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>{result.extra}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
