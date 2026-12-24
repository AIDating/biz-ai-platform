import { describe, expect, it } from "vitest";
import {
  blockedClientMatches,
  clientKindFromHistory,
  deriveClientKey,
  filterClientDirectory,
  findBlockedClient,
  findGroupedClient,
  groupClientRecords,
  normalizeClientEmail,
  normalizePhoneDigits,
  phoneFromVisitorKey,
  phoneSearchDigits,
} from "@/lib/clients";

const NOW = new Date("2026-12-24T12:00:00.000Z");

describe("client identity normalization", () => {
  it("normalizes Romanian and international phone digits", () => {
    expect(normalizePhoneDigits("0744 111 222")).toBe("40744111222");
    expect(normalizePhoneDigits("+40 744 111 222")).toBe("40744111222");
    expect(normalizePhoneDigits("0040744111222")).toBe("40744111222");
    expect(normalizePhoneDigits("744111222")).toBe("40744111222");
    expect(normalizePhoneDigits("123")).toBe("");
    expect(phoneSearchDigits("0744")).toBe("40744");
    expect(phoneFromVisitorKey("wa-40744111222")).toBe("40744111222");
    expect(phoneFromVisitorKey("phone-0744111222")).toBe("40744111222");
  });

  it("lowercases emails and rejects invalid values", () => {
    expect(normalizeClientEmail("  Andrei.Pop@Email.COM ")).toBe("andrei.pop@email.com");
    expect(normalizeClientEmail("not-an-email")).toBe("");
  });

  it("derives client keys in phone, email, then visitor order", () => {
    expect(deriveClientKey({ phone: "0744111222", email: "a@b.ro", visitorId: "vis_1" })).toBe("p:40744111222");
    expect(deriveClientKey({ email: "Andrei.Pop@Email.COM", visitorId: "vis_1" })).toBe("e:andrei.pop@email.com");
    expect(deriveClientKey({ visitorId: "vis_1" })).toBe("v:vis_1");
    expect(deriveClientKey({})).toBeNull();
  });
});

describe("client grouping", () => {
  it("collapses appointment, lead, and visitor rows that share a phone or visitor", () => {
    const grouped = groupClientRecords({
      now: NOW,
      visitors: [{ id: "vis_maria", name: "Maria Stan", phone: "0744111222", email: "" }],
      leads: [
        {
          id: "lead_maria",
          visitorId: "vis_maria",
          name: "Maria Stan",
          phone: "0744111222",
          email: "",
        },
      ],
      appointments: [
        {
          id: "apt_maria",
          visitorId: "vis_maria",
          clientName: "Maria Stan",
          clientPhone: "+40 744 111 222",
          clientEmail: "",
          service: "Tuns",
          status: "completed",
          startsAt: "2026-12-10T10:00:00.000Z",
          endsAt: "2026-12-10T10:30:00.000Z",
        },
        {
          id: "apt_elena",
          clientName: "Elena Nistor",
          clientPhone: "0733555019",
          clientEmail: "",
          service: "Manichiură",
          status: "booked",
          startsAt: "2026-12-26T13:00:00.000Z",
          endsAt: "2026-12-26T13:30:00.000Z",
        },
      ],
    });

    expect(grouped).toHaveLength(2);
    const maria = grouped.find((client) => client.clientKey === "p:40744111222");
    const elena = grouped.find((client) => client.clientKey === "p:40733555019");
    expect(maria?.name).toBe("Maria Stan");
    expect(maria?.visitorIds).toEqual(["vis_maria"]);
    expect(maria?.appointmentIds).toEqual(["apt_maria"]);
    expect(maria?.leadIds).toEqual(["lead_maria"]);
    expect(maria?.lastVisitAt).toBe("2026-12-10T10:00:00.000Z");
    expect(elena?.appointmentCount).toBe(1);
    expect(elena?.lastVisitAt).toBeNull();
    expect(findGroupedClient(grouped, "v:vis_maria")?.clientKey).toBe("p:40744111222");
  });

  it("skips name-only visitors that have no phone or email", () => {
    const grouped = groupClientRecords({
      now: NOW,
      visitors: [{ id: "vis_owner", name: "Owner", phone: "", email: "" }],
    });
    expect(grouped).toHaveLength(0);
  });

  it("groups email-only visitors separately from phone clients", () => {
    const grouped = groupClientRecords({
      now: NOW,
      visitors: [{ id: "vis_andrei", name: "Andrei Pop", phone: "", email: "Andrei.Pop@Email.COM" }],
      leads: [
        {
          id: "lead_andrei",
          visitorId: "vis_andrei",
          name: "Andrei Pop",
          phone: "",
          email: "andrei.pop@email.com",
        },
      ],
    });
    expect(grouped).toHaveLength(1);
    expect(grouped[0]?.clientKey).toBe("e:andrei.pop@email.com");
  });

  it("keeps live contact details when a saved overlay has an older phone", () => {
    const grouped = groupClientRecords({
      now: NOW,
      appointments: [
        {
          id: "apt_new_phone",
          visitorId: "vis_maria",
          clientName: "Maria Stan",
          clientPhone: "0733555019",
          clientEmail: "",
          service: "Tuns",
          status: "booked",
          startsAt: "2026-12-26T10:00:00.000Z",
          endsAt: "2026-12-26T10:30:00.000Z",
        },
      ],
      visitors: [{ id: "vis_maria", name: "Maria Stan", phone: "0733555019", email: "", anonKey: "wa-40744111222" }],
      overlays: [
        {
          id: "ov_maria",
          clientKey: "p:40744111222",
          name: "Maria Stan",
          phone: "0744111222",
          email: "",
          preferencesJson: "{}",
          staffNotes: "Prefers morning",
          isBlocked: false,
          blockedReason: "",
        },
      ],
    });
    expect(grouped).toHaveLength(1);
    expect(grouped[0]?.phone).toBe("0733555019");
    expect(grouped[0]?.aliasKeys).toEqual(expect.arrayContaining(["p:40733555019", "p:40744111222", "v:vis_maria"]));
    expect(grouped[0]?.staffNotes).toBe("Prefers morning");
  });

  it("treats a merged group as blocked when any overlay is blocked", () => {
    const grouped = groupClientRecords({
      now: NOW,
      visitors: [{ id: "vis_maria", name: "Maria Stan", phone: "0744111222", email: "maria@email.com" }],
      overlays: [
        {
          id: "ov_phone",
          clientKey: "p:40744111222",
          name: "Maria Stan",
          phone: "0744111222",
          email: "",
          preferencesJson: "{}",
          staffNotes: "",
          isBlocked: true,
          blockedReason: "No show",
        },
        {
          id: "ov_email",
          clientKey: "e:maria@email.com",
          name: "Maria Stan",
          phone: "",
          email: "maria@email.com",
          preferencesJson: "{}",
          staffNotes: "Call first",
          isBlocked: false,
          blockedReason: "",
        },
      ],
    });
    expect(grouped).toHaveLength(1);
    expect(grouped[0]?.isBlocked).toBe(true);
    expect(grouped[0]?.blockedReason).toBe("No show");
  });

  it("finds clients by local phone fragments after normalization", () => {
    const grouped = groupClientRecords({
      now: NOW,
      appointments: [
        {
          id: "apt_maria",
          clientName: "Maria Stan",
          clientPhone: "+40 744 111 222",
          clientEmail: "",
          service: "Tuns",
          status: "completed",
          startsAt: "2026-12-10T10:00:00.000Z",
          endsAt: "2026-12-10T10:30:00.000Z",
        },
      ],
    });
    expect(filterClientDirectory(grouped, { query: "0744" })).toHaveLength(1);
    expect(filterClientDirectory(grouped, { query: "744111222" })).toHaveLength(1);
  });
});

describe("new vs returning", () => {
  it("marks a client returning only after an earlier non-cancelled appointment", () => {
    expect(
      clientKindFromHistory(
        [{ status: "booked", startsAt: "2026-12-26T10:00:00.000Z" }],
        NOW,
      ),
    ).toBe("new");
    expect(
      clientKindFromHistory(
        [
          { status: "cancelled", startsAt: "2026-12-01T10:00:00.000Z" },
          { status: "booked", startsAt: "2026-12-26T10:00:00.000Z" },
        ],
        NOW,
      ),
    ).toBe("new");
    expect(
      clientKindFromHistory(
        [{ status: "completed", startsAt: "2026-12-10T10:00:00.000Z" }],
        NOW,
      ),
    ).toBe("returning");
  });

  it("computes directory badges from grouped appointment history", () => {
    const grouped = groupClientRecords({
      now: NOW,
      appointments: [
        {
          id: "past",
          clientName: "Ioana",
          clientPhone: "0733123456",
          clientEmail: "",
          service: "Igienizare",
          status: "completed",
          startsAt: "2026-12-01T09:00:00.000Z",
          endsAt: "2026-12-01T09:45:00.000Z",
        },
        {
          id: "future",
          clientName: "Ioana",
          clientPhone: "0733123456",
          clientEmail: "",
          service: "Consultație",
          status: "booked",
          startsAt: "2026-12-28T09:00:00.000Z",
          endsAt: "2026-12-28T09:30:00.000Z",
        },
      ],
    });
    expect(grouped[0]?.kind).toBe("returning");
    expect(filterClientDirectory(grouped, { filter: "returning" })).toHaveLength(1);
    expect(filterClientDirectory(grouped, { filter: "new" })).toHaveLength(0);
  });
});

describe("blocked client matching", () => {
  const blocked = [
    {
      clientKey: "p:40744111222",
      phone: "0744111222",
      email: "",
      isBlocked: true,
    },
    {
      clientKey: "e:blocked@email.com",
      phone: "",
      email: "blocked@email.com",
      isBlocked: true,
    },
    {
      clientKey: "v:vis_blocked",
      phone: "",
      email: "",
      isBlocked: true,
    },
  ];

  it("matches by normalized phone, lowercase email, or visitorId", () => {
    expect(blockedClientMatches(blocked[0]!, { phone: "+40 744 111 222" })).toBe(true);
    expect(blockedClientMatches(blocked[1]!, { email: "Blocked@Email.COM" })).toBe(true);
    expect(blockedClientMatches(blocked[2]!, { visitorId: "vis_blocked" })).toBe(true);
    expect(findBlockedClient(blocked, { phone: "0700000000" })).toBeNull();
    expect(findBlockedClient(blocked, { visitorId: "vis_other", phone: "0744111222" })?.clientKey).toBe(
      "p:40744111222",
    );
    expect(blockedClientMatches(blocked[0]!, { phone: "744111222" })).toBe(true);
  });

  it("matches grouped aliases and visitor ids even when the overlay snapshot is stale", () => {
    const blockedCard = {
      clientKey: "p:40744111222",
      phone: "0744111222",
      email: "",
      isBlocked: true,
      aliasKeys: ["p:40744111222", "p:40733555019", "v:vis_maria"],
      visitorIds: ["vis_maria"],
    };
    expect(blockedClientMatches(blockedCard, { visitorId: "vis_maria" })).toBe(true);
    expect(blockedClientMatches(blockedCard, { phone: "0733555019" })).toBe(true);
    expect(findBlockedClient([blockedCard], { visitorId: "vis_other", phone: "0700000000" })).toBeNull();
  });

  it("does not match unblocked overlay rows", () => {
    expect(
      blockedClientMatches(
        { clientKey: "p:40744111222", phone: "0744111222", email: "", isBlocked: false },
        { phone: "0744111222" },
      ),
    ).toBe(false);
  });
});
