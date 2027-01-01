/**
 * Channel seam.
 *
 * Implemented: web_widget, dashboard, whatsapp (Cloud API) and phone
 * (Twilio-compatible voice). Both adapters live in src/lib/channels, translate
 * their provider payloads into handleInbound() calls, and answer with the
 * tenant's own credentials. TikTok, Facebook, Instagram, YouTube and Google Ads
 * are still marketing-only placeholders; none of them publishes or spends.
 */
export const CHANNELS = [
  "web_widget",
  "dashboard",
  "whatsapp",
  "phone",
  "tiktok",
  "facebook",
  "instagram",
  "youtube",
  "google_ads",
] as const;

export type ChannelId = (typeof CHANNELS)[number];

export const FUTURE_CHANNELS = [
  "whatsapp",
  "phone",
  "tiktok",
  "facebook",
  "instagram",
  "youtube",
  "google_ads",
] as const satisfies readonly ChannelId[];

export type InboundMessage = {
  tenantId: string;
  channel: ChannelId;
  visitorKey: string;
  text: string;
  receivedAt: Date;
};

export interface ChannelAdapter {
  id: ChannelId;
  // parseWebhook(request: Request): Promise<InboundMessage | null>;
  // send(tenantId: string, visitorKey: string, text: string): Promise<void>;
}

/** Statuses a future marketing agent may set. Publishing is a separate, human step. */
export const PROPOSAL_STATUSES = [
  "draft",
  "pending_approval",
  "approved",
  "rejected",
  "published",
] as const;

export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export type ProposalDraft = {
  tenantId: string;
  channel: "facebook" | "instagram" | "tiktok" | "youtube" | "google_ads";
  title: string;
  body: string;
};
