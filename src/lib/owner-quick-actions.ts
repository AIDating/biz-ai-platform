import { planAllowsOwnerTool } from "@/lib/billing";

export type OwnerQuickAction = {
  id: string;
  tool: string;
  promptRo: string;
  promptEn: string;
};

const ACTIONS: OwnerQuickAction[] = [
  {
    id: "services",
    tool: "list_services",
    promptRo: "Arată-mi serviciile și prețurile.",
    promptEn: "Show my services and prices.",
  },
  {
    id: "marketing",
    tool: "list_marketing",
    promptRo: "Ce propuneri de marketing așteaptă aprobarea?",
    promptEn: "Which marketing drafts are waiting for approval?",
  },
  {
    id: "agent",
    tool: "get_agent_profile",
    promptRo: "Agentul este pornit și care sunt setările lui?",
    promptEn: "Is the agent on, and what are its settings?",
  },
  {
    id: "appointments",
    tool: "list_appointments",
    promptRo: "Ce programări am azi?",
    promptEn: "What appointments do I have today?",
  },
  {
    id: "conversations",
    tool: "list_conversations",
    promptRo: "Arată conversațiile recente.",
    promptEn: "Show recent conversations.",
  },
  {
    id: "customers",
    tool: "list_customers",
    promptRo: "Cine sunt clienții noi?",
    promptEn: "Who are the new customers?",
  },
];

/** Quick actions whose owner tool is allowed on this stored plan. */
export function ownerQuickActionsForPlan(plan: string): OwnerQuickAction[] {
  return ACTIONS.filter((action) => planAllowsOwnerTool(plan, action.tool));
}
