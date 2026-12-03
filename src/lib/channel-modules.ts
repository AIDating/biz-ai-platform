import type { Dictionary } from "@/i18n/ro";

/**
 * Dashboard structure for the WhatsApp and Phone AI modules.
 * Routes and labels only; no integration is implemented at this stage.
 */
export type ChannelModuleId = "whatsapp" | "phoneAi";

export type ChannelSection = {
  id: string;
  href: string;
  label: string;
};

export const CHANNEL_MODULE_ROOTS: Record<ChannelModuleId, string> = {
  whatsapp: "/dashboard/whatsapp",
  phoneAi: "/dashboard/phone-ai",
};

/** Page where the owner learns what is needed to connect the module. */
export const CHANNEL_SETUP_HREFS: Record<ChannelModuleId, string> = {
  whatsapp: "/dashboard/whatsapp/settings",
  phoneAi: "/dashboard/phone-ai/voice",
};

/** `Integration.channel` value of the existing per-tenant integration row. */
export const CHANNEL_INTEGRATION_KEYS: Record<ChannelModuleId, "whatsapp" | "phone"> = {
  whatsapp: "whatsapp",
  phoneAi: "phone",
};

export function channelSections(module: ChannelModuleId, dict: Dictionary): ChannelSection[] {
  if (module === "whatsapp") {
    const t = dict.whatsapp.tabs;
    return [
      { id: "overview", href: "/dashboard/whatsapp", label: t.overview },
      { id: "conversations", href: "/dashboard/whatsapp/conversations", label: t.conversations },
      { id: "contacts", href: "/dashboard/whatsapp/contacts", label: t.contacts },
      { id: "automations", href: "/dashboard/whatsapp/automations", label: t.automations },
      { id: "templates", href: "/dashboard/whatsapp/templates", label: t.templates },
      { id: "campaigns", href: "/dashboard/whatsapp/campaigns", label: t.campaigns },
      { id: "settings", href: "/dashboard/whatsapp/settings", label: t.settings },
      { id: "analytics", href: "/dashboard/whatsapp/analytics", label: t.analytics },
    ];
  }
  const t = dict.phoneAi.tabs;
  return [
    { id: "overview", href: "/dashboard/phone-ai", label: t.overview },
    { id: "calls", href: "/dashboard/phone-ai/calls", label: t.calls },
    { id: "agent", href: "/dashboard/phone-ai/agent", label: t.agent },
    { id: "numbers", href: "/dashboard/phone-ai/numbers", label: t.numbers },
    { id: "routing", href: "/dashboard/phone-ai/routing", label: t.routing },
    { id: "hours", href: "/dashboard/phone-ai/hours", label: t.hours },
    { id: "voice", href: "/dashboard/phone-ai/voice", label: t.voice },
    { id: "analytics", href: "/dashboard/phone-ai/analytics", label: t.analytics },
  ];
}

export type WhatsAppSectionId = keyof Dictionary["whatsapp"]["sections"];
export type PhoneAiSectionId = keyof Dictionary["phoneAi"]["sections"];
