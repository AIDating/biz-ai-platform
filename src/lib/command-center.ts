import "server-only";
import { ACTIVE_TODAY_APPOINTMENT_STATUSES } from "@/lib/appointments";
import { hasPremiumPlan, normalizePlan } from "@/lib/billing";
import { readChannelConfig } from "@/lib/channels/store";
import { basePrisma } from "@/lib/db";
import { loadBrief, loadPlatformLinks } from "@/lib/marketing";
import { tenantHasPremiumServices } from "@/lib/plan-access";
import { overlapsRange } from "@/lib/stay";
import { tenantDb } from "@/lib/tenant-db";
import { addZonedDays, startOfZonedDay } from "@/lib/time";

export type CommandCenterActivity = {
  id: string;
  kind: "lead" | "appointment" | "conversation" | "channel" | "marketing" | "video";
  title: string;
  detail: string;
  at: Date;
  href?: string;
  detailIsStatus?: boolean;
};

export type CommandCenterSnapshot = {
  premium: boolean;
  plan: string;
  status: string;
  timezone: string;
  agentEnabled: boolean;
  newLeads: number;
  todayAppointments: number;
  openConversations: number;
  pendingMarketing: number;
  videoJobs: number;
  channelEvents: number;
  whatsappConnected: boolean;
  phoneConnected: boolean;
  marketingConnected: number;
  marketingTotal: number;
  briefReady: boolean;
  activityCount: number;
  recentLeads: { id: string; name: string; phone: string; email: string }[];
  todayAgenda: {
    id: string;
    clientName: string;
    service: string;
    startsAt: Date;
    endsAt: Date;
  }[];
  recentActivity: CommandCenterActivity[];
};

export async function loadDashboardChrome(tenantId: string) {
  const db = tenantDb(tenantId);
  const [agent, tenant, newLeads, openConversations, pendingMarketing, recentLeads, recentProposals, recentOpenConversations] =
    await Promise.all([
      db.agentProfile.findFirst(),
      basePrisma.tenant.findUnique({
        where: { id: tenantId },
        select: { subscriptionPlan: true, subscriptionStatus: true, name: true },
      }),
      db.lead.count({ where: { status: "new" } }),
      db.conversation.count({ where: { status: "open", channel: { not: "dashboard" } } }),
      db.contentProposal.count({ where: { status: "pending_approval" } }),
      db.lead.findMany({ where: { status: "new" }, orderBy: { createdAt: "desc" }, take: 4 }),
      db.contentProposal.findMany({ where: { status: "pending_approval" }, orderBy: { createdAt: "desc" }, take: 4 }),
      db.conversation.findMany({
        where: { status: "open", channel: { not: "dashboard" } },
        orderBy: { lastMessageAt: "desc" },
        take: 4,
        include: { visitor: true },
      }),
    ]);
  const timezone = agent?.timezone ?? "Europe/Bucharest";
  const start = startOfZonedDay(new Date(), timezone);
  const end = addZonedDays(start, 1, timezone);
  const [todayAppointments, todayAgenda] = await Promise.all([
    db.appointment.count({
      where: { status: { in: [...ACTIVE_TODAY_APPOINTMENT_STATUSES] }, ...overlapsRange(start, end) },
    }),
    db.appointment.findMany({
      where: { status: { in: [...ACTIVE_TODAY_APPOINTMENT_STATUSES] }, ...overlapsRange(start, end) },
      orderBy: { startsAt: "asc" },
      take: 4,
    }),
  ]);
  const premium = hasPremiumPlan(tenant?.subscriptionPlan ?? "");
  const activityCount = premium
    ? newLeads + openConversations + pendingMarketing + todayAppointments
    : pendingMarketing;

  const activityItems = [
    ...(premium
      ? recentLeads.map((lead) => ({
          id: `lead-${lead.id}`,
          kind: "lead" as const,
          title: lead.name,
          detail: lead.phone || lead.email,
        }))
      : []),
    ...(premium
      ? recentOpenConversations.map((conversation) => ({
          id: `conv-${conversation.id}`,
          kind: "conversation" as const,
          title: conversation.visitor.name || conversation.channel,
          detail: conversation.status,
        }))
      : []),
    ...(premium
      ? todayAgenda.map((appointment) => ({
          id: `appt-${appointment.id}`,
          kind: "appointment" as const,
          title: appointment.clientName,
          detail: appointment.service || appointment.status,
          detailIsStatus: !appointment.service,
        }))
      : []),
    ...recentProposals.map((proposal) => ({
      id: `mkt-${proposal.id}`,
      kind: "marketing" as const,
      title: proposal.title || proposal.channel,
      detail: proposal.status,
    })),
  ].slice(0, 6);

  return {
    agentEnabled: Boolean(agent?.enabled),
    plan: tenant?.subscriptionPlan ?? "",
    status: tenant?.subscriptionStatus ?? "trial",
    tenantName: tenant?.name ?? "",
    activityCount,
    activityItems,
    premium,
  };
}

export async function loadCommandCenter(tenantId: string): Promise<CommandCenterSnapshot> {
  const db = tenantDb(tenantId);
  const [agent, tenant, premium, whatsapp, phone, links, brief] = await Promise.all([
    db.agentProfile.findFirst(),
    basePrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { subscriptionPlan: true, subscriptionStatus: true },
    }),
    tenantHasPremiumServices(tenantId),
    readChannelConfig(tenantId, "whatsapp"),
    readChannelConfig(tenantId, "phone"),
    loadPlatformLinks(db),
    loadBrief(db),
  ]);
  const timezone = agent?.timezone ?? "Europe/Bucharest";
  const start = startOfZonedDay(new Date(), timezone);
  const end = addZonedDays(start, 1, timezone);

  const [
    newLeads,
    todayAppointments,
    openConversations,
    pendingMarketing,
    videoJobs,
    channelEvents,
    recentLeads,
    todayAgenda,
    recentConversations,
    recentProposals,
    recentJobs,
    recentChannelEvents,
  ] = await Promise.all([
    db.lead.count({ where: { status: "new" } }),
    db.appointment.count({ where: { status: { in: [...ACTIVE_TODAY_APPOINTMENT_STATUSES] }, ...overlapsRange(start, end) } }),
    db.conversation.count({ where: { status: "open", channel: { not: "dashboard" } } }),
    db.contentProposal.count({ where: { status: "pending_approval" } }),
    db.aiVideoJob.count(),
    db.channelEvent.count(),
    db.lead.findMany({ where: { status: "new" }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.appointment.findMany({
      where: { status: { in: [...ACTIVE_TODAY_APPOINTMENT_STATUSES] }, ...overlapsRange(start, end) },
      orderBy: { startsAt: "asc" },
    }),
    db.conversation.findMany({ orderBy: { lastMessageAt: "desc" }, take: 5 }),
    db.contentProposal.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    db.aiVideoJob.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    db.channelEvent.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  const recentActivity: CommandCenterActivity[] = [
    ...recentLeads.map((lead) => ({
      id: `lead-${lead.id}`,
      kind: "lead" as const,
      title: lead.name,
      detail: lead.phone || lead.email,
      at: lead.createdAt,
      href: premium ? "/dashboard/clienti" : undefined,
    })),
    ...todayAgenda.map((appointment) => ({
      id: `appt-${appointment.id}`,
      kind: "appointment" as const,
      title: appointment.clientName,
      detail: appointment.service || appointment.status,
      detailIsStatus: !appointment.service,
      at: appointment.startsAt,
      href: premium ? "/dashboard/programari" : undefined,
    })),
    ...recentConversations
      .filter((conversation) => conversation.channel !== "dashboard")
      .map((conversation) => ({
      id: `conv-${conversation.id}`,
      kind: "conversation" as const,
      title: conversation.channel,
      detail: conversation.status,
      at: conversation.lastMessageAt,
      href: premium ? `/dashboard/conversatii/${conversation.id}` : undefined,
    })),
    ...recentProposals.map((proposal) => ({
      id: `mkt-${proposal.id}`,
      kind: "marketing" as const,
      title: proposal.title || proposal.channel,
      detail: proposal.status,
      at: proposal.createdAt,
      href: "/dashboard/marketing",
    })),
    ...recentJobs.map((job) => ({
      id: `job-${job.id}`,
      kind: "video" as const,
      title: job.prompt.slice(0, 80),
      detail: job.status,
      at: job.createdAt,
      href: "/dashboard/ai-studio",
    })),
    ...recentChannelEvents.map((event) => ({
      id: `ch-${event.id}`,
      kind: "channel" as const,
      title: event.channel,
      detail: event.kind,
      at: event.createdAt,
      href: event.channel === "phone" ? "/dashboard/phone-ai" : event.channel === "whatsapp" ? "/dashboard/whatsapp" : undefined,
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 8);

  const marketingConnected = links.filter((link) => link.connected || link.hasKeys).length;

  return {
    premium,
    plan: normalizePlan(tenant?.subscriptionPlan),
    status: tenant?.subscriptionStatus ?? "trial",
    timezone,
    agentEnabled: Boolean(agent?.enabled),
    newLeads,
    todayAppointments,
    openConversations,
    pendingMarketing,
    videoJobs,
    channelEvents,
    whatsappConnected: whatsapp.enabled,
    phoneConnected: phone.enabled,
    marketingConnected,
    marketingTotal: links.length,
    briefReady: Boolean(brief),
    activityCount: premium
      ? newLeads + openConversations + pendingMarketing + todayAppointments
      : pendingMarketing,
    recentLeads: recentLeads.map((lead) => ({
      id: lead.id,
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
    })),
    todayAgenda: todayAgenda.map((appointment) => ({
      id: appointment.id,
      clientName: appointment.clientName,
      service: appointment.service,
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
    })),
    recentActivity: premium
      ? recentActivity
      : recentActivity.filter((item) => item.kind === "marketing" || item.kind === "video"),
  };
}
