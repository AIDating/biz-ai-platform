import "server-only";
import { hasPremiumPlan } from "@/lib/billing";
import { loadKlingKeyState } from "@/lib/ai-studio-kling";
import { isChannelReady, readChannelConfig, readChannelSecrets } from "@/lib/channels/store";
import { basePrisma } from "@/lib/db";
import { loadPlatformLinks } from "@/lib/marketing";
import { tenantDb } from "@/lib/tenant-db";
import { overlapsRange } from "@/lib/stay";
import { addZonedDays, startOfZonedDay } from "@/lib/time";

export type CommandCenterActivity = {
  id: string;
  kind: "lead" | "appointment" | "conversation" | "channel" | "marketing" | "video";
  title: string;
  detail: string;
  at: Date;
  href: string;
};

export async function loadDashboardChrome(tenantId: string) {
  const db = tenantDb(tenantId);
  const [agent, tenant, newLeads, openConversations, pendingProposals, failedEvents] = await Promise.all([
    db.agentProfile.findFirst(),
    basePrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { subscriptionPlan: true, subscriptionStatus: true, name: true },
    }),
    db.lead.count({ where: { status: "new" } }),
    db.conversation.count({ where: { status: "open", channel: { not: "dashboard" } } }),
    db.contentProposal.count({ where: { status: "pending_approval" } }),
    db.channelEvent.count({ where: { status: "failed" } }),
  ]);
  const premium = hasPremiumPlan(tenant?.subscriptionPlan ?? "");

  return {
    agentEnabled: Boolean(agent?.enabled),
    timezone: agent?.timezone ?? "Europe/Bucharest",
    plan: tenant?.subscriptionPlan ?? "",
    status: tenant?.subscriptionStatus ?? "",
    businessName: tenant?.name ?? "",
    notificationCount: newLeads + pendingProposals + (premium ? openConversations + failedEvents : 0),
    activity: await loadRecentActivity(tenantId, premium),
  };
}

export async function loadCommandCenter(tenantId: string) {
  const db = tenantDb(tenantId);
  const [agent, tenant] = await Promise.all([
    db.agentProfile.findFirst(),
    basePrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { subscriptionPlan: true, subscriptionStatus: true },
    }),
  ]);
  const plan = tenant?.subscriptionPlan ?? "";
  const premium = hasPremiumPlan(plan);
  const timezone = agent?.timezone ?? "Europe/Bucharest";
  const start = startOfZonedDay(new Date(), timezone);
  const end = addZonedDays(start, 1, timezone);

  const [
    newLeads,
    todayAppointments,
    conversations,
    widgetConversations,
    channelEvents,
    pendingProposals,
    videoJobs,
    leads,
    appointments,
    whatsappConfig,
    whatsappSecrets,
    phoneConfig,
    phoneSecrets,
    platforms,
    kling,
    draft,
  ] = await Promise.all([
    db.lead.count({ where: { status: "new" } }),
    db.appointment.count({ where: { status: "booked", ...overlapsRange(start, end) } }),
    db.conversation.count({ where: { channel: { not: "dashboard" } } }),
    db.conversation.count({ where: { channel: "web_widget" } }),
    db.channelEvent.count(),
    db.contentProposal.count({ where: { status: "pending_approval" } }),
    db.aiVideoJob.count(),
    db.lead.findMany({ where: { status: "new" }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.appointment.findMany({
      where: { status: "booked", ...overlapsRange(start, end) },
      orderBy: { startsAt: "asc" },
    }),
    readChannelConfig(tenantId, "whatsapp"),
    readChannelSecrets(tenantId, "whatsapp"),
    readChannelConfig(tenantId, "phone"),
    readChannelSecrets(tenantId, "phone"),
    loadPlatformLinks(db),
    loadKlingKeyState(db),
    basePrisma.onboardingDraft.findUnique({
      where: { tenantId },
      select: { status: true },
    }),
  ]);

  const whatsappConnected = Boolean(
    whatsappConfig.enabled && isChannelReady("whatsapp", { fields: whatsappConfig.fields, secrets: whatsappSecrets.secrets }),
  );
  const phoneConnected = Boolean(
    phoneConfig.enabled && isChannelReady("phone", { fields: phoneConfig.fields, secrets: phoneSecrets.secrets }),
  );
  const marketingConnected = platforms.filter((platform) => platform.connected).length;

  return {
    premium,
    timezone,
    agentEnabled: Boolean(agent?.enabled),
    onboardingIncomplete: Boolean(draft && draft.status !== "ready_for_checkout"),
    kpis: {
      newLeads,
      todayAppointments,
      conversations,
      channelEvents,
      pendingProposals,
      videoJobs,
    },
    leads,
    appointments,
    channels: {
      whatsappConnected,
      phoneConnected,
      marketingConnected,
      marketingTotal: platforms.length,
      klingConnected: kling.connected,
      widgetConversations,
    },
    activity: await loadRecentActivity(tenantId, premium),
  };
}

async function loadRecentActivity(tenantId: string, premium: boolean): Promise<CommandCenterActivity[]> {
  const db = tenantDb(tenantId);
  const [leads, appointments, conversations, events, proposals, jobs] = await Promise.all([
    db.lead.findMany({ orderBy: { createdAt: "desc" }, take: 4 }),
    premium
      ? db.appointment.findMany({ orderBy: { createdAt: "desc" }, take: 4 })
      : Promise.resolve([]),
    premium
      ? db.conversation.findMany({
          where: { channel: { not: "dashboard" } },
          orderBy: { lastMessageAt: "desc" },
          take: 4,
          include: { visitor: true },
        })
      : Promise.resolve([]),
    premium ? db.channelEvent.findMany({ orderBy: { createdAt: "desc" }, take: 4 }) : Promise.resolve([]),
    db.contentProposal.findMany({ orderBy: { createdAt: "desc" }, take: 3 }),
    db.aiVideoJob.findMany({ orderBy: { createdAt: "desc" }, take: 3 }),
  ]);

  const items: CommandCenterActivity[] = [
    ...leads.map((lead) => ({
      id: `lead-${lead.id}`,
      kind: "lead" as const,
      title: lead.name,
      detail: lead.phone || lead.email || lead.source,
      at: lead.createdAt,
      href: premium ? "/dashboard/clienti" : "/dashboard",
    })),
    ...appointments.map((appointment) => ({
      id: `appointment-${appointment.id}`,
      kind: "appointment" as const,
      title: appointment.clientName,
      detail: appointment.service,
      at: appointment.createdAt,
      href: "/dashboard/programari",
    })),
    ...conversations.map((conversation) => ({
      id: `conversation-${conversation.id}`,
      kind: "conversation" as const,
      title: conversation.visitor.name || conversation.channel,
      detail: conversation.channel,
      at: conversation.lastMessageAt,
      href: premium ? `/dashboard/conversatii/${conversation.id}` : "/dashboard/conversatii",
    })),
    ...events.map((event) => ({
      id: `channel-${event.id}`,
      kind: "channel" as const,
      title: event.channel,
      detail: event.status,
      at: event.createdAt,
      href: event.channel === "phone" ? "/dashboard/phone-ai" : "/dashboard/whatsapp",
    })),
    ...proposals.map((proposal) => ({
      id: `marketing-${proposal.id}`,
      kind: "marketing" as const,
      title: proposal.title || proposal.channel,
      detail: proposal.status,
      at: proposal.createdAt,
      href: "/dashboard/marketing",
    })),
    ...jobs.map((job) => ({
      id: `video-${job.id}`,
      kind: "video" as const,
      title: job.prompt.slice(0, 80),
      detail: job.status,
      at: job.createdAt,
      href: "/dashboard/ai-studio",
    })),
  ];

  return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 8);
}
