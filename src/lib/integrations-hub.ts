import "server-only";
import { hasPremiumPlan, normalizePlan } from "@/lib/billing";
import { readChannelConfig } from "@/lib/channels/store";
import { loadKlingKeyState } from "@/lib/ai-studio-kling";
import { basePrisma } from "@/lib/db";
import { llmMode } from "@/lib/llm";
import { loadPlatformKeyStates } from "@/lib/marketing-oauth";
import { MARKETING_PLATFORMS, type MarketingPlatform } from "@/lib/marketing-platforms";
import { tenantDb } from "@/lib/tenant-db";

export type IntegrationStatus =
  | "connected"
  | "keys_saved"
  | "not_connected"
  | "demo"
  | "platform_ready"
  | "key_issued";

export type IntegrationCardId =
  | "openai"
  | "kling"
  | "widget"
  | MarketingPlatform
  | "whatsapp"
  | "phone";

export type IntegrationCard = {
  id: IntegrationCardId;
  href: string;
  status: IntegrationStatus;
  locked: boolean;
  accountLabel: string | null;
};

export function openaiIntegrationStatus(modeId: "openai" | "mock"): IntegrationStatus {
  return modeId === "openai" ? "platform_ready" : "demo";
}

export function klingIntegrationStatus(state: { hasKey: boolean; connected: boolean }): IntegrationStatus {
  if (state.connected) return "connected";
  if (state.hasKey) return "keys_saved";
  return "not_connected";
}

export function marketingIntegrationStatus(state: {
  connected: boolean;
  source: "tenant" | "env" | "none";
}): IntegrationStatus {
  if (state.connected) return "connected";
  if (state.source === "tenant") return "keys_saved";
  return "not_connected";
}

export function channelIntegrationStatus(input: {
  enabled: boolean;
  hasCredentials: boolean;
}): IntegrationStatus {
  if (input.enabled) return "connected";
  if (input.hasCredentials) return "keys_saved";
  return "not_connected";
}

export function widgetIntegrationStatus(input: { premium: boolean; publicKey: string }): IntegrationStatus {
  if (!input.premium) return "not_connected";
  return input.publicKey ? "key_issued" : "not_connected";
}

function channelHasCredentials(config: {
  fields: Record<string, string>;
  secretHints: Record<string, string>;
}) {
  return (
    Object.values(config.fields).some((value) => value.trim().length > 0) ||
    Object.values(config.secretHints).some((value) => value.trim().length > 0)
  );
}

export async function loadIntegrationsHub(tenantId: string): Promise<{
  plan: string;
  premium: boolean;
  cards: IntegrationCard[];
}> {
  const db = tenantDb(tenantId);
  const [tenant, kling, marketing, whatsapp, phone] = await Promise.all([
    basePrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { subscriptionPlan: true, publicKey: true },
    }),
    loadKlingKeyState(db),
    loadPlatformKeyStates(db),
    readChannelConfig(tenantId, "whatsapp"),
    readChannelConfig(tenantId, "phone"),
  ]);
  const plan = normalizePlan(tenant?.subscriptionPlan);
  const premium = hasPremiumPlan(plan);
  const mode = llmMode();

  const cards: IntegrationCard[] = [
    {
      id: "openai",
      href: "/dashboard/agent",
      status: openaiIntegrationStatus(mode.id),
      locked: false,
      accountLabel: mode.id === "openai" ? mode.model : null,
    },
    {
      id: "kling",
      href: "/dashboard/ai-studio",
      status: klingIntegrationStatus(kling),
      locked: false,
      accountLabel: kling.apiKeyMasked,
    },
    {
      id: "widget",
      href: "/dashboard/widget",
      status: widgetIntegrationStatus({ premium, publicKey: tenant?.publicKey ?? "" }),
      locked: !premium,
      accountLabel: null,
    },
    ...MARKETING_PLATFORMS.map((platform) => {
      const state = marketing.find((item) => item.channel === platform);
      return {
        id: platform,
        href: "/dashboard/marketing",
        status: marketingIntegrationStatus({
          connected: Boolean(state?.connected),
          source: state?.source ?? "none",
        }),
        locked: false,
        accountLabel: state?.accountLabel ?? null,
      } satisfies IntegrationCard;
    }),
    {
      id: "whatsapp",
      href: "/dashboard/whatsapp",
      status: channelIntegrationStatus({
        enabled: whatsapp.enabled,
        hasCredentials: channelHasCredentials(whatsapp),
      }),
      locked: !premium,
      accountLabel: whatsapp.fields.displayPhoneNumber || whatsapp.fields.phoneNumberId || null,
    },
    {
      id: "phone",
      href: "/dashboard/phone-ai",
      status: channelIntegrationStatus({
        enabled: phone.enabled,
        hasCredentials: channelHasCredentials(phone),
      }),
      locked: !premium,
      accountLabel: phone.fields.phoneNumber || null,
    },
  ];

  return { plan, premium, cards };
}
