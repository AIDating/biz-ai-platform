import { planAllowsOwnerTool } from "@/lib/billing";

export type OwnerQuickPrompt = {
  id: string;
  tool: string;
  label: string;
  message: string;
};

const PROMPTS: { id: string; tool: string; ro: { label: string; message: string }; en: { label: string; message: string } }[] = [
  {
    id: "services",
    tool: "list_services",
    ro: { label: "Servicii", message: "Listează serviciile și prețurile." },
    en: { label: "Services", message: "List my services and prices." },
  },
  {
    id: "marketing",
    tool: "list_marketing",
    ro: { label: "Marketing", message: "Arată drafturile de marketing care așteaptă aprobarea." },
    en: { label: "Marketing", message: "Show marketing drafts waiting for approval." },
  },
  {
    id: "agent",
    tool: "get_agent_profile",
    ro: { label: "Agent AI", message: "Care este starea și profilul agentului?" },
    en: { label: "AI Agent", message: "What is the agent status and profile?" },
  },
  {
    id: "appointments",
    tool: "list_appointments",
    ro: { label: "Programări", message: "Ce programări am azi?" },
    en: { label: "Appointments", message: "What appointments do I have today?" },
  },
  {
    id: "conversations",
    tool: "list_conversations",
    ro: { label: "Conversații", message: "Arată conversațiile recente." },
    en: { label: "Conversations", message: "Show recent conversations." },
  },
  {
    id: "customers",
    tool: "list_customers",
    ro: { label: "Clienți", message: "Cine sunt clienții noi?" },
    en: { label: "Customers", message: "Who are the new customers?" },
  },
];

/** Quick prompts whose owner tool is allowed on this plan. */
export function ownerQuickPrompts(plan: string, locale: "ro" | "en"): OwnerQuickPrompt[] {
  return PROMPTS.filter((prompt) => planAllowsOwnerTool(plan, prompt.tool)).map((prompt) => ({
    id: prompt.id,
    tool: prompt.tool,
    label: prompt[locale].label,
    message: prompt[locale].message,
  }));
}
