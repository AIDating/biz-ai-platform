import { CircleDashed } from "lucide-react";
import Link from "next/link";

import { ConnectionStatus, type IntegrationRecordState } from "@/components/channels/connection-status";
import { EmptyState } from "@/components/channels/empty-state";
import { SectionTabs } from "@/components/channels/section-tabs";
import { StatCard } from "@/components/channels/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import { requireUser } from "@/lib/auth";
import {
  CHANNEL_INTEGRATION_KEYS,
  CHANNEL_MODULE_ROOTS,
  CHANNEL_SETUP_HREFS,
  channelSections,
  type ChannelModuleId,
  type PhoneAiSectionId,
  type WhatsAppSectionId,
} from "@/lib/channel-modules";
import { tenantDb } from "@/lib/tenant-db";

/** Reads only the existing Integration row flag for this tenant's channel. */
async function readIntegrationRecord(tenantId: string, module: ChannelModuleId): Promise<IntegrationRecordState> {
  const row = await tenantDb(tenantId).integration.findFirst({
    where: { channel: CHANNEL_INTEGRATION_KEYS[module] },
    select: { enabled: true },
  });
  if (!row) return "missing";
  return row.enabled ? "enabled" : "disabled";
}

function setupLabel(module: ChannelModuleId, dict: Awaited<ReturnType<typeof getDictionary>>) {
  return module === "whatsapp" ? dict.channels.openSettings : dict.channels.openVoiceSettings;
}

/** Shared header + tabs for /dashboard/whatsapp and /dashboard/phone-ai. */
export async function ChannelModuleLayout({
  module,
  children,
}: {
  module: ChannelModuleId;
  children: React.ReactNode;
}) {
  await requireUser();
  const dict = await getDictionary();
  const copy = module === "whatsapp" ? dict.whatsapp : dict.phoneAi;
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-4xl">{copy.title}</h1>
          <Badge tone="warn">{dict.channels.notConnected}</Badge>
        </div>
        <p className="mt-2 max-w-2xl text-muted-foreground">{copy.subtitle}</p>
      </div>
      <SectionTabs
        items={channelSections(module, dict)}
        rootHref={CHANNEL_MODULE_ROOTS[module]}
        label={dict.channels.tabsLabel}
      />
      <div>{children}</div>
    </div>
  );
}

export async function ChannelOverview({ module }: { module: ChannelModuleId }) {
  const user = await requireUser();
  const dict = await getDictionary();
  const record = await readIntegrationRecord(user.tenantId, module);
  const c = dict.channels;
  const recordStateLabel =
    record === "enabled" ? c.recordEnabled : record === "disabled" ? c.recordDisabled : c.recordMissing;
  const setupHref = CHANNEL_SETUP_HREFS[module];
  const stats =
    module === "whatsapp"
      ? [
          dict.whatsapp.stats.conversations,
          dict.whatsapp.stats.messages,
          dict.whatsapp.stats.contacts,
          dict.whatsapp.stats.campaigns,
        ]
      : [
          dict.phoneAi.stats.total,
          dict.phoneAi.stats.aiHandled,
          dict.phoneAi.stats.transferred,
          dict.phoneAi.stats.missed,
          dict.phoneAi.stats.avgDuration,
          dict.phoneAi.stats.bookings,
          dict.phoneAi.stats.autoResolution,
        ];
  const sections = channelSections(module, dict).filter((section) => section.id !== "overview");
  const sectionCopy = module === "whatsapp" ? dict.whatsapp.sections : dict.phoneAi.sections;
  const sectionsTitle = module === "whatsapp" ? dict.whatsapp.sectionsTitle : dict.phoneAi.sectionsTitle;

  return (
    <div className="space-y-8">
      <ConnectionStatus
        title={module === "whatsapp" ? dict.whatsapp.statusTitle : dict.phoneAi.statusTitle}
        body={module === "whatsapp" ? dict.whatsapp.statusBody : dict.phoneAi.statusBody}
        notConnectedLabel={c.notConnected}
        setupRequiredLabel={c.setupRequired}
        recordLabel={c.recordLabel}
        recordStateLabel={recordStateLabel}
        recordNote={c.recordNote}
        action={{ href: setupHref, label: setupLabel(module, dict) }}
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((label) => (
          <StatCard key={label} label={label} hint={c.noDataHint} />
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl">{sectionsTitle}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sections.map((section) => {
            const detail = (sectionCopy as Record<string, { body: string }>)[section.id];
            return (
              <Link key={section.href} href={section.href} className="block h-full">
                <Card className="h-full transition-colors hover:border-[#e10600]">
                  <CardHeader>
                    <CardTitle className="text-xl">{section.label}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{detail?.body}</p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function PlannedList({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#e10600]" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export async function ChannelSectionPage({
  module,
  section,
}:
  | { module: "whatsapp"; section: WhatsAppSectionId }
  | { module: "phoneAi"; section: PhoneAiSectionId }) {
  await requireUser();
  const dict = await getDictionary();
  const copy =
    module === "whatsapp"
      ? dict.whatsapp.sections[section as WhatsAppSectionId]
      : dict.phoneAi.sections[section as PhoneAiSectionId];
  const setupHref = CHANNEL_SETUP_HREFS[module];
  const actions: { href: string; label: string; variant?: "default" | "outline" | "brass" }[] = [
    { href: setupHref, label: setupLabel(module, dict), variant: "brass" },
  ];
  if (module === "phoneAi" && section === "hours") {
    actions.push({ href: "/dashboard/agent", label: dict.channels.openAgentSettings, variant: "outline" });
  }

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h2 className="font-display text-3xl">{copy.title}</h2>
        <p className="mt-2 text-muted-foreground">{copy.body}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PlannedList title={dict.channels.plannedTitle} items={copy.planned} />
        <EmptyState title={copy.emptyTitle} body={copy.emptyBody} actions={actions} />
      </div>
    </div>
  );
}

function CredentialChecklist({ title, items, stateLabel }: { title: string; items: string[]; stateLabel: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0">
              <span className="flex min-w-0 items-start gap-2 text-sm">
                <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-[#6d6d6d]" aria-hidden />
                <span>{item}</span>
              </span>
              <Badge tone="neutral" className="shrink-0">
                {stateLabel}
              </Badge>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Integration settings (WhatsApp) / Voice settings (Phone AI): explains required credentials, no form. */
export async function ChannelSetupPage({ module }: { module: ChannelModuleId }) {
  const user = await requireUser();
  const dict = await getDictionary();
  const record = await readIntegrationRecord(user.tenantId, module);
  const c = dict.channels;
  const recordStateLabel =
    record === "enabled" ? c.recordEnabled : record === "disabled" ? c.recordDisabled : c.recordMissing;
  const credentials =
    module === "whatsapp"
      ? [
          dict.whatsapp.credentials.wabaId,
          dict.whatsapp.credentials.phoneNumberId,
          dict.whatsapp.credentials.systemUserToken,
          dict.whatsapp.credentials.appSecret,
          dict.whatsapp.credentials.verifyToken,
        ]
      : [
          dict.phoneAi.credentials.accountSid,
          dict.phoneAi.credentials.apiKey,
          dict.phoneAi.credentials.phoneNumber,
          dict.phoneAi.credentials.voiceProvider,
        ];
  const pageTitle = module === "whatsapp" ? dict.whatsapp.tabs.settings : dict.phoneAi.tabs.voice;
  const pageBody = module === "whatsapp" ? dict.whatsapp.settingsExtra : dict.phoneAi.settingsExtra;

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h2 className="font-display text-3xl">{pageTitle}</h2>
        <p className="mt-2 text-muted-foreground">{pageBody}</p>
      </div>

      <ConnectionStatus
        title={module === "whatsapp" ? dict.whatsapp.statusTitle : dict.phoneAi.statusTitle}
        body={module === "whatsapp" ? dict.whatsapp.statusBody : dict.phoneAi.statusBody}
        notConnectedLabel={c.notConnected}
        setupRequiredLabel={c.setupRequired}
        recordLabel={c.recordLabel}
        recordStateLabel={recordStateLabel}
        recordNote={c.recordNote}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CredentialChecklist title={c.credentialsTitle} items={credentials} stateLabel={c.checkLater} />
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{c.secureTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{c.secureNote}</p>
            <p className="border-l-2 border-[#e10600] pl-3 text-sm">{c.noFormNote}</p>
          </CardContent>
        </Card>
      </div>

      <Button asChild size="sm" variant="outline">
        <Link href={CHANNEL_MODULE_ROOTS[module]}>{c.backToOverview}</Link>
      </Button>
    </div>
  );
}
