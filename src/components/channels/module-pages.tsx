import { CircleDashed } from "lucide-react";
import Link from "next/link";

import { disconnectChannelAction } from "@/app/dashboard/actions";
import { ChannelConnectForm } from "@/components/channels/channel-connect-form";
import { ChannelSetupGuide } from "@/components/channels/setup-guide";
import { META_APPS_URL, TWILIO_CONSOLE_URL } from "@/lib/channels/provider-links";
import { ConnectionStatus, type IntegrationRecordState } from "@/components/channels/connection-status";
import { EmptyState } from "@/components/channels/empty-state";
import { SectionTabs } from "@/components/channels/section-tabs";
import { StatCard } from "@/components/channels/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import { requestBaseUrl } from "@/lib/base-url";
import { requireUser } from "@/lib/auth";
import { readChannelStats } from "@/lib/channels/stats";
import { readChannelConfig } from "@/lib/channels/store";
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
  const user = await requireUser();
  const dict = await getDictionary();
  const copy = module === "whatsapp" ? dict.whatsapp : dict.phoneAi;
  const config = await readChannelConfig(user.tenantId, CHANNEL_INTEGRATION_KEYS[module]);
  const connected = config.enabled;
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-4xl">{copy.title}</h1>
          <Badge tone={connected ? "good" : "warn"}>
            {connected ? dict.channels.connect.statusOn : dict.channels.notConnected}
          </Badge>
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
  const stats: { key: string; label: string }[] =
    module === "whatsapp"
      ? [
          { key: "conversations", label: dict.whatsapp.stats.conversations },
          { key: "messages", label: dict.whatsapp.stats.messages },
          { key: "contacts", label: dict.whatsapp.stats.contacts },
          { key: "campaigns", label: dict.whatsapp.stats.campaigns },
        ]
      : [
          { key: "total", label: dict.phoneAi.stats.total },
          { key: "aiHandled", label: dict.phoneAi.stats.aiHandled },
          { key: "transferred", label: dict.phoneAi.stats.transferred },
          { key: "missed", label: dict.phoneAi.stats.missed },
          { key: "avgDuration", label: dict.phoneAi.stats.avgDuration },
          { key: "bookings", label: dict.phoneAi.stats.bookings },
          { key: "autoResolution", label: dict.phoneAi.stats.autoResolution },
        ];
  const values = await readChannelStats(user.tenantId, module === "whatsapp" ? "whatsapp" : "phone");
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
        {stats.map((stat) => (
          <StatCard key={stat.key} label={stat.label} value={values[stat.key] ?? null} hint={c.noDataHint} />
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

function CredentialChecklist({
  title,
  items,
  filledLabel,
  missingLabel,
}: {
  title: string;
  items: { label: string; filled: boolean }[];
  filledLabel: string;
  missingLabel: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.label} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0">
              <span className="flex min-w-0 items-start gap-2 text-sm">
                <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span>{item.label}</span>
              </span>
              <Badge tone={item.filled ? "good" : "warn"} className="shrink-0">
                {item.filled ? filledLabel : missingLabel}
              </Badge>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** WhatsApp settings / Phone AI voice: real credentials, webhook URL, on-off. */
export async function ChannelSetupPage({ module }: { module: ChannelModuleId }) {
  const user = await requireUser();
  const dict = await getDictionary();
  const baseUrl = await requestBaseUrl();
  const channel = CHANNEL_INTEGRATION_KEYS[module];
  const config = await readChannelConfig(user.tenantId, channel);
  const record = config.enabled ? "enabled" : config.updatedAt ? "disabled" : "missing";
  const c = dict.channels;
  const recordStateLabel =
    record === "enabled" ? c.recordEnabled : record === "disabled" ? c.recordDisabled : c.recordMissing;
  const credentials =
    module === "whatsapp"
      ? [
          { label: dict.whatsapp.credentials.wabaId, filled: Boolean(config.fields.wabaId) },
          { label: dict.whatsapp.credentials.phoneNumberId, filled: Boolean(config.fields.phoneNumberId) },
          { label: dict.whatsapp.credentials.systemUserToken, filled: Boolean(config.secretHints.accessToken) },
          { label: dict.whatsapp.credentials.appSecret, filled: Boolean(config.secretHints.appSecret) },
          { label: dict.whatsapp.credentials.verifyToken, filled: Boolean(config.secretHints.verifyToken) },
        ]
      : [
          { label: dict.phoneAi.credentials.accountSid, filled: Boolean(config.fields.accountSid) },
          { label: dict.phoneAi.credentials.apiKey, filled: Boolean(config.secretHints.authToken) },
          { label: dict.phoneAi.credentials.phoneNumber, filled: Boolean(config.fields.phoneNumber) },
        ];
  const pageTitle = module === "whatsapp" ? dict.whatsapp.tabs.settings : dict.phoneAi.tabs.voice;
  const pageBody = module === "whatsapp" ? dict.whatsapp.settingsExtra : dict.phoneAi.settingsExtra;
  const guide = module === "whatsapp" ? dict.whatsapp.guide : dict.phoneAi.guide;
  const webhookUrl = `${baseUrl}/api/channels/${channel}/${user.publicKey}`;
  const lastEvent = await tenantDb(user.tenantId).channelEvent.findFirst({
    where: { channel },
    orderBy: { createdAt: "desc" },
    select: { kind: true, status: true, createdAt: true },
  });

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h2 className="font-display text-3xl">{pageTitle}</h2>
        <p className="mt-2 text-muted-foreground">{pageBody}</p>
      </div>

      <ChannelSetupGuide
        title={guide.title}
        intro={guide.intro}
        steps={guide.steps}
        webhookUrl={webhookUrl}
        webhookLabel={c.connect.webhook}
        webhookHint={module === "whatsapp" ? c.connect.webhookHintWhatsApp : c.connect.webhookHintPhone}
        copyLabel={c.connect.copy}
        copiedLabel={c.connect.copied}
        openHref={module === "whatsapp" ? META_APPS_URL : TWILIO_CONSOLE_URL}
        openLabel={c.connect.openKeys}
      />

      <ConnectionStatus
        title={module === "whatsapp" ? dict.whatsapp.statusTitle : dict.phoneAi.statusTitle}
        body={module === "whatsapp" ? dict.whatsapp.statusBody : dict.phoneAi.statusBody}
        notConnectedLabel={c.notConnected}
        setupRequiredLabel={c.setupRequired}
        recordLabel={c.recordLabel}
        recordStateLabel={recordStateLabel}
        recordNote={c.recordNote}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{c.connect.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ChannelConnectForm
            channel={channel}
            dict={dict}
            webhookUrl={webhookUrl}
            fields={config.fields}
            secretHints={config.secretHints}
            enabled={config.enabled}
          />
          <p className="text-xs text-muted-foreground">{c.secureNote}</p>
          <div className="flex flex-wrap items-center gap-3 border-t pt-3">
            <p className="text-xs text-muted-foreground">
              {c.connect.lastEvent}: {lastEvent ? `${lastEvent.kind} · ${lastEvent.status}` : c.connect.noEvent}
            </p>
            {config.updatedAt ? (
              <form action={disconnectChannelAction}>
                <input type="hidden" name="channel" value={channel} />
                <Button type="submit" size="sm" variant="ghost">
                  {c.connect.disconnect}
                </Button>
              </form>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CredentialChecklist
          title={c.credentialsTitle}
          items={credentials}
          filledLabel={c.checkFilled}
          missingLabel={c.checkMissing}
        />
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{c.secureTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{c.secureNote}</p>
            <p className="border-l-2 border-[#e10600] pl-3 text-sm">{c.checklistTitle}</p>
          </CardContent>
        </Card>
      </div>

      <Button asChild size="sm" variant="outline">
        <Link href={CHANNEL_MODULE_ROOTS[module]}>{c.backToOverview}</Link>
      </Button>
    </div>
  );
}
