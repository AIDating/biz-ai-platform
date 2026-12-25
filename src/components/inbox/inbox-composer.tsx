"use client";

import { useActionState, useState } from "react";
import {
  sendInboxWhatsAppReplyAction,
  type InboxActionState,
} from "@/app/dashboard/conversatii/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Dictionary } from "@/i18n/ro";

const initial: InboxActionState = { ok: false, error: "" };

export function InboxWhatsAppComposer({
  conversationId,
  dict,
  within24hWindow,
  windowExpiresLabel,
  connected,
}: {
  conversationId: string;
  dict: Dictionary;
  within24hWindow: boolean;
  windowExpiresLabel: string;
  connected: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [state, action, pending] = useActionState(async (prev: InboxActionState, formData: FormData) => {
    const result = await sendInboxWhatsAppReplyAction(prev, formData);
    if (result.ok) setDraft("");
    return result;
  }, initial);
  const canSend = within24hWindow && connected;

  return (
    <div className="space-y-2 border-t border-white/10 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className={within24hWindow ? "text-emerald-300" : "text-[#ffb4b0]"}>
          {within24hWindow ? dict.conversations.windowOpen : dict.conversations.windowClosedShort}
        </p>
        {windowExpiresLabel ? (
          <p className="text-muted-foreground">
            {dict.conversations.windowExpires.replace("{when}", windowExpiresLabel)}
          </p>
        ) : null}
      </div>
      {!connected ? <p className="text-xs text-[#ffb4b0]">{dict.conversations.whatsappDisconnected}</p> : null}
      {!within24hWindow ? <p className="text-xs text-muted-foreground">{dict.conversations.windowClosed}</p> : null}
      <form action={action} className="space-y-2">
        <input type="hidden" name="id" value={conversationId} />
        <input type="hidden" name="takeOver" value="1" />
        <Textarea
          name="text"
          rows={2}
          maxLength={2000}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          disabled={!canSend || pending}
          placeholder={dict.conversations.replyPlaceholder}
          className="min-h-12 rounded-2xl border-white/10 bg-black/20"
        />
        {state.error ? <p className="text-sm text-[#ffb4b0]">{state.error}</p> : null}
        {state.ok ? <p className="text-sm text-emerald-300">{dict.conversations.replySent}</p> : null}
        <Button type="submit" disabled={!canSend || pending}>
          {pending ? dict.conversations.sending : dict.conversations.sendReply}
        </Button>
      </form>
    </div>
  );
}
