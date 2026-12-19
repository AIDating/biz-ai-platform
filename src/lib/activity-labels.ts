import type { Dictionary } from "@/i18n/ro";
import type { CommandCenterActivity } from "@/lib/command-center";

type ActivityLike = {
  kind?: CommandCenterActivity["kind"] | "lead" | "appointment" | "conversation" | "marketing";
  title: string;
  detail: string;
  /** True only when `detail` is a stored status key, never a free-text service name. */
  detailIsStatus?: boolean;
};

export function localizeActivityTitle(item: ActivityLike, dict: Dictionary) {
  if (item.kind === "conversation" || item.kind === "channel" || item.kind === "marketing") {
    return channelLabel(item.title, dict) ?? item.title;
  }
  return item.title;
}

export function localizeActivityDetail(item: ActivityLike, dict: Dictionary) {
  if (!item.kind) return item.detail;
  if (item.kind === "lead") return item.detail;
  if (item.kind === "appointment") {
    if (!item.detailIsStatus) return item.detail;
    return dict.status[item.detail as keyof typeof dict.status] ?? item.detail;
  }
  if (item.kind === "conversation") {
    if (item.detail === "open") return dict.dash.activityOpen;
    if (item.detail === "closed") return dict.dash.activityClosed;
    return dict.status[item.detail as keyof typeof dict.status] ?? item.detail;
  }
  if (item.kind === "marketing") {
    return dict.marketing.proposals.statuses[item.detail as keyof typeof dict.marketing.proposals.statuses] ?? item.detail;
  }
  if (item.kind === "video") {
    return dict.aiStudio.video.statuses[item.detail as keyof typeof dict.aiStudio.video.statuses] ?? item.detail;
  }
  if (item.kind === "channel") {
    return dict.dash.channelKinds[item.detail as keyof typeof dict.dash.channelKinds] ?? item.detail;
  }
  return item.detail;
}

export function localizeActivityKind(kind: CommandCenterActivity["kind"], dict: Dictionary) {
  return dict.dash.activityKinds[kind];
}

function channelLabel(value: string, dict: Dictionary) {
  return dict.status[value as keyof typeof dict.status];
}
