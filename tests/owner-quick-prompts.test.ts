import { describe, expect, it } from "vitest";
import { ownerQuickPrompts } from "@/lib/owner-quick-prompts";

describe("owner quick prompts", () => {
  it("only offers Business Store tools on business and start", () => {
    for (const plan of ["business", "start"] as const) {
      const tools = ownerQuickPrompts(plan, "en").map((prompt) => prompt.tool);
      expect(tools).toEqual(["list_services", "list_marketing", "get_agent_profile"]);
    }
  });

  it("adds Premium Services prompts on premium", () => {
    const tools = ownerQuickPrompts("premium", "ro").map((prompt) => prompt.tool);
    expect(tools).toEqual([
      "list_services",
      "list_marketing",
      "get_agent_profile",
      "list_appointments",
      "list_conversations",
      "list_customers",
    ]);
  });
});
