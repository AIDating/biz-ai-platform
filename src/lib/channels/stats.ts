import { basePrisma } from "@/lib/db";

/**
 * Numbers shown on the WhatsApp / Phone AI overview.
 *
 * Only values the platform actually records are filled in; anything the
 * adapter does not measure yet stays null and the card shows a dash instead of
 * a made-up figure.
 */
export type ChannelStatValue = string | null;

export type ChannelStats = Record<string, ChannelStatValue>;

export async function readChannelStats(tenantId: string, module: "whatsapp" | "phone"): Promise<ChannelStats> {
  const channel = module === "whatsapp" ? "whatsapp" : "phone";

  const conversations = await basePrisma.conversation.findMany({
    where: { tenantId, channel },
    select: { id: true, visitorId: true },
  });
  const conversationIds = conversations.map((row) => row.id);
  const messages =
    conversationIds.length === 0
      ? 0
      : await basePrisma.message.count({ where: { tenantId, conversationId: { in: conversationIds } } });
  const contacts = new Set(conversations.map((row) => row.visitorId)).size;

  const [received, replied, failed] = await Promise.all([
    basePrisma.channelEvent.count({ where: { tenantId, channel } }),
    basePrisma.channelEvent.count({ where: { tenantId, channel, status: "replied" } }),
    basePrisma.channelEvent.count({ where: { tenantId, channel, status: "failed" } }),
  ]);
  const bookings = await basePrisma.appointment.count({ where: { tenantId, source: channel } });

  if (module === "whatsapp") {
    return {
      conversations: conversations.length === 0 ? null : String(conversations.length),
      messages: messages === 0 ? null : String(messages),
      contacts: contacts === 0 ? null : String(contacts),
      campaigns: null,
    };
  }

  const handled = received === 0 ? null : `${Math.round((replied / received) * 100)}%`;
  return {
    total: received === 0 ? null : String(received),
    aiHandled: received === 0 ? null : String(replied),
    transferred: null,
    missed: received === 0 ? null : String(failed),
    avgDuration: null,
    bookings: bookings === 0 ? null : String(bookings),
    autoResolution: handled,
  };
}
