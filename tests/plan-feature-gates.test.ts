import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import {
  PLAN_NOT_INCLUDED,
  PREMIUM_SERVICES_OWNER_TOOLS,
  VISITOR_BOOKING_TOOLS,
  planAllowsDashboardPath,
  planAllowsOwnerTool,
  planAllowsPublicWidget,
  planAllowsVisitorBookingTool,
  publicWidgetPlanError,
} from "@/lib/billing";
import { buildDashboardNavItems } from "@/lib/dashboard-nav-items";
import { buildSystemPrompt } from "@/lib/prompt";
import { buildOwnerSystemPrompt } from "@/lib/owner-prompt";
import { isPremiumServicesOwnerIntent } from "@/lib/owner-llm";
import {
  OWNER_TOOL_DEFINITIONS,
  ownerToolDefinitionsForPlan,
  premiumServicesRequiredToolResult,
} from "@/lib/owner-tools";
import type { AgentContext } from "@/lib/llm/types";
import { readFileSync } from "node:fs";
import path from "node:path";

const BUSINESS_STORE_ALLOWED_OWNER_TOOLS = [
  "list_services",
  "upsert_service",
  "remove_service",
  "list_marketing",
  "update_marketing_brief",
  "create_marketing_draft",
  "decide_marketing_post",
  "get_agent_profile",
  "set_agent_enabled",
  "update_agent_profile",
];

const context: AgentContext = {
  locale: "en",
  businessName: "Acme",
  description: "Shop",
  services: [],
  hoursText: "Mon–Fri",
  tone: "profesional",
  customInstructions: "",
  greeting: "Hello",
  slotMinutes: 30,
  timezone: "Europe/London",
};

describe("owner chat tool gates", () => {
  it("blocks appointment, conversation, customer and booking tools on Business Store and legacy Start", () => {
    for (const plan of ["business", "start"] as const) {
      for (const name of PREMIUM_SERVICES_OWNER_TOOLS) {
        expect(planAllowsOwnerTool(plan, name), `${plan} ${name}`).toBe(false);
      }
      for (const name of BUSINESS_STORE_ALLOWED_OWNER_TOOLS) {
        expect(planAllowsOwnerTool(plan, name), `${plan} ${name}`).toBe(true);
      }
    }
  });

  it("allows every owner tool on Premium Services", () => {
    for (const tool of OWNER_TOOL_DEFINITIONS) {
      expect(planAllowsOwnerTool("premium", tool.function.name)).toBe(true);
    }
    expect(ownerToolDefinitionsForPlan("premium")).toHaveLength(OWNER_TOOL_DEFINITIONS.length);
  });

  it("omits Premium Services tools from the Business Store and legacy Start tool lists", () => {
    for (const plan of ["business", "start"] as const) {
      const names = ownerToolDefinitionsForPlan(plan).map((tool) => tool.function.name);
      expect(names).toEqual(BUSINESS_STORE_ALLOWED_OWNER_TOOLS);
      expect(names.some((name) => (PREMIUM_SERVICES_OWNER_TOOLS as readonly string[]).includes(name))).toBe(
        false,
      );
    }
  });

  it("returns a polite upgrade result with the pricing link when a blocked tool is executed", () => {
    const enResult = premiumServicesRequiredToolResult("en");
    const roResult = premiumServicesRequiredToolResult("ro");
    expect(enResult).toMatchObject({
      ok: false,
      error: PLAN_NOT_INCLUDED,
      href: "/#pricing",
      summary: en.planGate.cta,
    });
    expect(String((enResult.data as { message: string }).message)).toContain("RedLine Premium Services");
    expect(String((enResult.data as { message: string }).message)).toContain("/#pricing");
    expect(roResult.error).toBe(PLAN_NOT_INCLUDED);
    expect(String((roResult.data as { message: string }).message)).toContain("RedLine Premium Services");
    expect(ro.ownerChat.premiumServicesRequired).toContain("/#pricing");
  });

  it("treats questions about appointments, conversations and customers as Premium Services intent", () => {
    expect(isPremiumServicesOwnerIntent("Show my appointments tomorrow")).toBe(true);
    expect(isPremiumServicesOwnerIntent("Ce programări am?")).toBe(true);
    expect(isPremiumServicesOwnerIntent("List conversations")).toBe(true);
    expect(isPremiumServicesOwnerIntent("Cine sunt clienții noi?")).toBe(true);
    expect(isPremiumServicesOwnerIntent("What free slots are open?")).toBe(true);
    expect(isPremiumServicesOwnerIntent("Update the marketing brief")).toBe(false);
    expect(isPremiumServicesOwnerIntent("Schimbă prețul la serviciul consult")).toBe(false);
  });

  it("tells the Business Store co-pilot to upsell Premium Services instead of using booking tools", () => {
    const store = buildOwnerSystemPrompt(context, { hasPremiumServices: false });
    const premium = buildOwnerSystemPrompt(context, { hasPremiumServices: true });
    expect(store).toContain("RedLine Business Store");
    expect(store).toContain("RedLine Premium Services");
    expect(store).toContain("/#pricing");
    expect(store).not.toContain("list_free_slots");
    expect(premium).toContain("list_free_slots");
    expect(premium).not.toContain("RedLine Business Store");
  });
});

describe("locked Premium nav items keep server-side path gates", () => {
  it("shows Premium sections in the Business Store menu while planAllowsDashboardPath still blocks them", () => {
    const items = buildDashboardNavItems(en, "business");
    const locked = items.filter((item) => item.locked).map((item) => item.href);
    expect(locked).toEqual([
      "/dashboard/phone-ai",
      "/dashboard/whatsapp",
      "/dashboard/notificari",
      "/dashboard/programari",
      "/dashboard/clienti",
      "/dashboard/conversatii",
      "/dashboard/widget",
    ]);
    for (const href of locked) {
      expect(planAllowsDashboardPath("business", href)).toBe(false);
      expect(planAllowsDashboardPath("start", href)).toBe(false);
      expect(planAllowsDashboardPath("premium", href)).toBe(true);
    }
  });
});

describe("public widget and visitor booking tool gates", () => {
  it("blocks the public widget for Business Store and legacy Start, and allows it for Premium Services", () => {
    expect(planAllowsPublicWidget("business")).toBe(false);
    expect(planAllowsPublicWidget("start")).toBe(false);
    expect(planAllowsPublicWidget("premium")).toBe(true);
    expect(publicWidgetPlanError("business")).toEqual({ error: "plan_not_included", status: 403 });
    expect(publicWidgetPlanError("start")).toEqual({ error: "plan_not_included", status: 403 });
    expect(publicWidgetPlanError("premium")).toBeNull();
  });

  it("never allows list_slots, book_appointment or save_lead on Business Store or legacy Start", () => {
    expect(VISITOR_BOOKING_TOOLS).toEqual(["save_lead", "list_slots", "book_appointment"]);
    for (const plan of ["business", "start"] as const) {
      for (const name of VISITOR_BOOKING_TOOLS) {
        expect(planAllowsVisitorBookingTool(plan, name), `${plan} ${name}`).toBe(false);
      }
    }
    for (const name of VISITOR_BOOKING_TOOLS) {
      expect(planAllowsVisitorBookingTool("premium", name)).toBe(true);
    }
  });

  it("drops booking tools from the public system prompt when booking is disabled", () => {
    const disabled = buildSystemPrompt({ ...context, bookingEnabled: false });
    const enabled = buildSystemPrompt({ ...context, bookingEnabled: true });
    expect(disabled).not.toContain("list_slots");
    expect(disabled).not.toContain("book_appointment");
    expect(disabled).not.toContain("save_lead");
    expect(disabled).toContain("not available");
    expect(enabled).toContain("list_slots");
    expect(enabled).toContain("book_appointment");
  });

  it("returns a 403 plan_not_included error from the widget API and a Chat unavailable embed", () => {
    const widget = readFileSync(
      path.join(process.cwd(), "src/app/api/widget/[publicKey]/route.ts"),
      "utf8",
    );
    const embed = readFileSync(path.join(process.cwd(), "src/app/embed/[publicKey]/page.tsx"), "utf8");
    const panel = readFileSync(path.join(process.cwd(), "src/components/chat-panel.tsx"), "utf8");
    expect(widget).toContain("publicWidgetPlanError");
    expect(widget).toContain("denied.error");
    expect(embed).toContain("planAllowsPublicWidget");
    expect(embed).toContain("dict.chat.unavailable");
    expect(en.chat.unavailable).toMatch(/not available/i);
    expect(ro.chat.unavailable).toMatch(/nu este disponibil/i);
    expect(panel).toContain("setMissing(true)");
    expect(panel).toContain("copy.unavailable");
  });
});
