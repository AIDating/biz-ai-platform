import { deriveClientKey, normalizePhoneDigits } from "@/lib/client-identity";
import {
  clientNotificationsOptOut,
  serializeClientNotificationsOptOut,
} from "@/lib/clients";
import { basePrisma } from "@/lib/db";
import { loadTenantNotificationSettings } from "@/lib/notifications/config";
import { optOutConfirmationMessage } from "@/lib/notifications/templates";

const OPT_OUT_KEYWORDS = new Set(["stop", "dezabonare", "unsubscribe"]);
const OPT_IN_KEYWORDS = new Set(["start", "abonare"]);

export type OptOutCommand = "opt_out" | "opt_in";

/** Exact, case-insensitive match after trim. Extra words are ignored as a command. */
export function matchNotificationKeyword(text: string): OptOutCommand | null {
  const value = String(text ?? "").trim().toLowerCase();
  if (OPT_OUT_KEYWORDS.has(value)) return "opt_out";
  if (OPT_IN_KEYWORDS.has(value)) return "opt_in";
  return null;
}

export async function findClientOptOut(tenantId: string, input: { phone?: string; clientKey?: string }): Promise<boolean> {
  const keys = new Set<string>();
  if (input.clientKey) keys.add(input.clientKey);
  const derived = deriveClientKey({ phone: input.phone });
  if (derived) keys.add(derived);
  if (keys.size === 0) return false;
  const rows = await basePrisma.client.findMany({
    where: { tenantId, clientKey: { in: [...keys] } },
    select: { preferencesJson: true },
  });
  return rows.some((row) => clientNotificationsOptOut(row.preferencesJson));
}

export async function setClientNotificationsOptOut(input: {
  tenantId: string;
  phone?: string;
  clientKey?: string;
  name?: string;
  optedOut: boolean;
}): Promise<{ clientKey: string } | null> {
  const clientKey = input.clientKey || deriveClientKey({ phone: input.phone });
  if (!clientKey) return null;
  const phone = normalizePhoneDigits(input.phone) ? String(input.phone ?? "").slice(0, 40) : "";
  const existing = await basePrisma.client.findFirst({
    where: { tenantId: input.tenantId, clientKey },
  });
  const preferencesJson = serializeClientNotificationsOptOut(existing?.preferencesJson, input.optedOut);
  if (existing) {
    await basePrisma.client.updateMany({
      where: { id: existing.id, tenantId: input.tenantId },
      data: {
        preferencesJson,
        phone: existing.phone || phone,
        name: existing.name || String(input.name ?? "").slice(0, 80),
      },
    });
  } else {
    await basePrisma.client.create({
      data: {
        tenantId: input.tenantId,
        clientKey,
        name: String(input.name ?? "").slice(0, 80),
        phone,
        preferencesJson,
      },
    });
  }
  return { clientKey };
}

export async function handleWhatsAppOptOutKeyword(input: {
  tenantId: string;
  phone: string;
  text: string;
}): Promise<{ handled: boolean; reply: string }> {
  const command = matchNotificationKeyword(input.text);
  if (!command) return { handled: false, reply: "" };
  const settings = await loadTenantNotificationSettings(input.tenantId);
  await setClientNotificationsOptOut({
    tenantId: input.tenantId,
    phone: input.phone,
    optedOut: command === "opt_out",
  });
  return {
    handled: true,
    reply: optOutConfirmationMessage(settings.language, command === "opt_out"),
  };
}
