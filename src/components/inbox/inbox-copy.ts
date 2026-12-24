import type { Dictionary } from "@/i18n/ro";
import type { InboxCustomerChannel } from "@/lib/inbox";

export function inboxChannelLabel(channel: string, dict: Dictionary): string {
  if (channel === "web_widget") return dict.conversations.channelSite;
  if (channel === "whatsapp") return dict.conversations.channelWhatsapp;
  if (channel === "phone") return dict.conversations.channelPhone;
  return dict.status[channel as "web_widget"] ?? channel;
}

export function inboxStatusLabel(status: string, dict: Dictionary): string {
  if (status === "handed_over") return dict.conversations.statusHandedOver;
  if (status === "closed") return dict.conversations.statusClosed;
  return dict.conversations.statusOpen;
}

export function inboxStatusBadgeLabel(status: string, dict: Dictionary): string {
  if (status === "handed_over") return dict.conversations.statusHandedOver;
  if (status === "closed") return dict.conversations.statusClosedBadge;
  return dict.conversations.statusOpenBadge;
}

export function inboxRoleLabel(role: string, dict: Dictionary): string {
  if (role === "visitor") return dict.conversations.roleClient;
  if (role === "staff") return dict.conversations.roleStaff;
  return dict.conversations.roleAi;
}

export function inboxChannelFilterLabel(channel: InboxCustomerChannel | "all", dict: Dictionary): string {
  if (channel === "all") return dict.conversations.filterAll;
  return inboxChannelLabel(channel, dict);
}
