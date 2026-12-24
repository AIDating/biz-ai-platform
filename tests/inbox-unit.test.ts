import { describe, expect, it } from "vitest";
import { phoneFromChannelAnonKey } from "@/lib/client-identity";
import { deriveClientKey } from "@/lib/clients";
import {
  buildInboxThreadSummary,
  filterInboxThreads,
  summarizeClientForInbox,
  isOwnerDashboardThread,
  matchesInboxSearch,
  parseInboxFilters,
  resolveInboxVisitorPhone,
  whatsappCareWindow,
  whatsappReplyDestination,
  type InboxConversationRecord,
  type InboxThreadSummary,
} from "@/lib/inbox";

const NOW = new Date("2026-12-24T12:00:00.000Z");

function visitor( partial: Partial<InboxConversationRecord["visitor"]> & { id: string; anonKey: string }) {
  return {
    name: "",
    email: "",
    phone: "",
    source: "web_widget",
    ...partial,
  };
}

function thread(partial: Partial<InboxThreadSummary> & Pick<InboxThreadSummary, "id" | "channel" | "status">): InboxThreadSummary {
  return {
    lastMessageAt: NOW.toISOString(),
    preview: "",
    messageCount: 1,
    visitorName: "Client",
    visitorPhone: "",
    visitorEmail: "",
    anonKey: "anon",
    client: {
      clientKey: null,
      clientPath: null,
      name: "Client",
      phone: "",
      email: "",
      isBlocked: false,
      blockedReason: "",
      staffNotes: "",
      preferences: { preferredWorker: "", preferredTime: "", notes: "" },
      upcomingCount: 0,
      pastCount: 0,
      nextAppointment: null,
      upcomingAppointments: [],
    },
    whatsappWindow: null,
    ...partial,
  };
}

describe("inbox channel identity fallback", () => {
  it("extracts WhatsApp and Phone digits from anonKey when Visitor.phone is empty", () => {
    expect(phoneFromChannelAnonKey("wa-40744111222")).toBe("40744111222");
    expect(phoneFromChannelAnonKey("phone-40722111999")).toBe("40722111999");
    expect(resolveInboxVisitorPhone({ phone: "", anonKey: "wa-40744111222" })).toBe("40744111222");
    expect(resolveInboxVisitorPhone({ phone: "0744111222", anonKey: "wa-40744111222" })).toBe("0744111222");
    expect(deriveClientKey({ phone: resolveInboxVisitorPhone({ phone: "", anonKey: "wa-40744111222" }) })).toBe(
      "p:40744111222",
    );
    expect(deriveClientKey({ phone: resolveInboxVisitorPhone({ phone: "", anonKey: "phone-0733555019" }) })).toBe(
      "p:40733555019",
    );
  });

  it("sends staff WhatsApp replies to the Meta anonKey identity, not a mutable visitor phone", () => {
    expect(whatsappReplyDestination({ anonKey: "wa-40744111222" })).toBe("40744111222");
    expect(whatsappReplyDestination({ anonKey: "phone-40744111222" })).toBe("");
    expect(whatsappReplyDestination({ anonKey: "widget-uuid-key" })).toBe("");
  });
});

describe("WhatsApp 24h customer-care window", () => {
  it("is open inside 24 hours of the latest visitor message", () => {
    const window = whatsappCareWindow("2026-12-24T01:00:00.000Z", NOW);
    expect(window.within24hWindow).toBe(true);
    expect(window.windowExpiresAt).toBe("2026-12-25T01:00:00.000Z");
  });

  it("closes after 24 hours and when the client never wrote", () => {
    expect(whatsappCareWindow("2026-12-23T11:59:00.000Z", NOW).within24hWindow).toBe(false);
    expect(whatsappCareWindow(null, NOW)).toEqual({
      within24hWindow: false,
      windowExpiresAt: null,
      lastVisitorMessageAt: null,
    });
  });
});

describe("inbox filtering and owner-chat exclusion", () => {
  const threads = [
    thread({
      id: "w1",
      channel: "web_widget",
      status: "open",
      visitorName: "Ioana Vasilescu",
      visitorPhone: "0733123456",
      preview: "Vreau o igienizare",
    }),
    thread({
      id: "wa1",
      channel: "whatsapp",
      status: "handed_over",
      visitorName: "Maria Stan",
      visitorPhone: "40744111222",
      anonKey: "wa-40744111222",
      preview: "Putem muta ora?",
    }),
    thread({
      id: "p1",
      channel: "phone",
      status: "closed",
      visitorName: "Radu Ionescu",
      visitorPhone: "40722111999",
      anonKey: "phone-40722111999",
      preview: "Am sunat pentru o programare",
    }),
  ];

  it("filters by channel and status", () => {
    expect(filterInboxThreads(threads, { channel: "whatsapp", status: "all", query: "" }).map((row) => row.id)).toEqual([
      "wa1",
    ]);
    expect(filterInboxThreads(threads, { channel: "all", status: "closed", query: "" }).map((row) => row.id)).toEqual(["p1"]);
    expect(filterInboxThreads(threads, { channel: "web_widget", status: "open", query: "" }).map((row) => row.id)).toEqual([
      "w1",
    ]);
  });

  it("searches name, phone, email, anonKey digits, and preview", () => {
    expect(matchesInboxSearch(threads[0]!, "igienizare")).toBe(true);
    expect(matchesInboxSearch(threads[1]!, "0744111222")).toBe(true);
    expect(matchesInboxSearch({ ...threads[1]!, visitorEmail: "maria@example.com" }, "maria@example.com")).toBe(true);
    expect(matchesInboxSearch(threads[2]!, "40722111999")).toBe(true);
    expect(filterInboxThreads(threads, { channel: "all", status: "all", query: "muta" }).map((row) => row.id)).toEqual([
      "wa1",
    ]);
  });

  it("excludes the internal owner dashboard chat", () => {
    expect(isOwnerDashboardThread({ channel: "dashboard", anonKey: "owner:user_1" })).toBe(true);
    expect(
      buildInboxThreadSummary({
        conversation: {
          id: "owner",
          channel: "dashboard",
          status: "open",
          lastMessageAt: NOW,
          visitor: visitor({ id: "vis_owner", anonKey: "owner:user_1", name: "Owner", source: "dashboard" }),
        },
        directory: [],
        appointments: [],
        now: NOW,
      }),
    ).toBeNull();
    expect(parseInboxFilters({ channel: "dashboard", status: "nope", q: "  ana  " })).toEqual({
      channel: "all",
      status: "all",
      query: "ana",
    });
  });

  it("links a WhatsApp thread to the CRM card from anonKey digits", () => {
    const summary = buildInboxThreadSummary({
      conversation: {
        id: "wa-empty-phone",
        channel: "whatsapp",
        status: "open",
        lastMessageAt: NOW,
        preview: "Bună",
        messageCount: 2,
        lastVisitorMessageAt: "2026-12-24T10:00:00.000Z",
        visitor: visitor({ id: "vis_wa", anonKey: "wa-40744111222", name: "Maria Stan", source: "whatsapp" }),
      },
      directory: [],
      appointments: [
        {
          id: "apt_1",
          visitorId: "vis_wa",
          clientName: "Maria Stan",
          clientPhone: "0744111222",
          clientEmail: "",
          service: "Tuns",
          status: "confirmed",
          startsAt: "2026-12-26T10:00:00.000Z",
          endsAt: "2026-12-26T10:45:00.000Z",
        },
      ],
      now: NOW,
    });
    expect(summary?.client.clientKey).toBe("p:40744111222");
    expect(summary?.client.clientPath).toBe("/dashboard/clienti/p%3A40744111222");
    expect(summary?.client.upcomingCount).toBe(1);
    expect(summary?.whatsappWindow?.within24hWindow).toBe(true);
  });

  it("keeps grouped client appointments that belong to another visitor on the same card", () => {
    const summary = summarizeClientForInbox({
      visitor: visitor({ id: "vis_wa", anonKey: "wa-40744111222", name: "Maria Stan", source: "whatsapp" }),
      directory: [
        {
          clientKey: "p:40744111222",
          aliasKeys: ["p:40744111222"],
          name: "Maria Stan",
          phone: "40744111222",
          email: "",
          visitorIds: ["vis_wa", "vis_widget"],
          appointmentIds: ["apt_widget"],
          leadIds: [],
          appointmentCount: 1,
          lastVisitAt: null,
          kind: "returning",
          isBlocked: false,
          blockedReason: "",
          staffNotes: "",
          preferences: { preferredWorker: "", preferredTime: "", notes: "" },
          overlayId: null,
        },
      ],
      appointments: [
        {
          id: "apt_widget",
          visitorId: "vis_widget",
          clientName: "Maria Stan",
          clientPhone: "",
          clientEmail: "",
          service: "Tuns",
          status: "confirmed",
          startsAt: "2026-12-26T10:00:00.000Z",
          endsAt: "2026-12-26T10:45:00.000Z",
        },
      ],
      now: NOW,
    });
    expect(summary.upcomingCount).toBe(1);
    expect(summary.nextAppointment?.id).toBe("apt_widget");
  });
});
