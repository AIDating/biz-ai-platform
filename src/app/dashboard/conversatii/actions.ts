"use server";

import { revalidatePath } from "next/cache";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { sendInboxWhatsAppReply, updateInboxConversationStatus } from "@/lib/inbox";

export type InboxActionState = { ok: boolean; error: string };

function refreshInbox(conversationId: string) {
  revalidatePath("/dashboard/conversatii");
  revalidatePath(`/dashboard/conversatii/${conversationId}`);
  revalidatePath("/dashboard/clienti");
}

export async function setInboxConversationStatusAction(formData: FormData) {
  const user = await requireUser();
  const conversationId = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (!conversationId) return;
  await updateInboxConversationStatus({
    tenantId: user.tenantId,
    conversationId,
    status,
  });
  refreshInbox(conversationId);
}

export async function sendInboxWhatsAppReplyAction(
  _prev: InboxActionState,
  formData: FormData,
): Promise<InboxActionState> {
  const user = await requireUser();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const conversationId = String(formData.get("id") ?? "").trim();
  const text = String(formData.get("text") ?? "");
  const takeOver = String(formData.get("takeOver") ?? "1") !== "0";
  if (!conversationId) return { ok: false, error: dict.conversations.missing };

  const result = await sendInboxWhatsAppReply({
    tenantId: user.tenantId,
    conversationId,
    text,
    takeOver,
  });
  if (!result.ok) {
    return { ok: false, error: replyErrorCopy(result.error, dict.conversations, locale) };
  }
  refreshInbox(conversationId);
  return { ok: true, error: "" };
}

function replyErrorCopy(
  error: string,
  copy: Awaited<ReturnType<typeof getDictionary>>["conversations"],
  locale: "ro" | "en",
): string {
  if (error === "window_closed") return copy.windowClosed;
  if (error === "not_connected") return copy.whatsappDisconnected;
  if (error === "not_whatsapp") return copy.replyWhatsappOnly;
  if (error === "empty") return copy.replyEmpty;
  if (error === "not_premium") return copy.premiumRequired;
  if (error === "no_phone") return copy.missingPhone;
  if (error === "send_failed") return copy.sendFailed;
  if (error === "missing") return copy.missing;
  return locale === "en" ? "The reply could not be sent." : "Răspunsul nu a putut fi trimis.";
}
