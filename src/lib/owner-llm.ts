import "server-only";
import { dictionaryFor } from "@/i18n";
import { hasPremiumPlan } from "@/lib/billing";
import { buildOwnerSystemPrompt } from "@/lib/owner-prompt";
import {
  executeOwnerTool,
  ownerToolDefinitionsForPlan,
  premiumServicesRequiredToolResult,
  type OwnerToolResult,
} from "@/lib/owner-tools";
import type { AgentContext, ChatTurn } from "@/lib/llm/types";
import { llmMode } from "@/lib/llm";

export type OwnerLlmResult = {
  text: string;
  actions: OwnerToolResult[];
};

async function runOpenAiOwner(
  context: AgentContext,
  messages: ChatTurn[],
  tenantId: string,
  plan: string,
): Promise<OwnerLlmResult> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error("missing_key");
  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const actions: OwnerToolResult[] = [];
  const tools = ownerToolDefinitionsForPlan(plan);
  const convo: Record<string, unknown>[] = [
    {
      role: "system",
      content: buildOwnerSystemPrompt(context, { hasPremiumServices: hasPremiumPlan(plan) }),
    },
    ...messages.map((message) => ({ role: message.role, content: message.content })),
  ];

  for (let step = 0; step < 4; step += 1) {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: convo,
        tools,
      }),
    });
    if (!response.ok) throw new Error(`model_${response.status}`);
    const payload = (await response.json()) as {
      choices?: {
        message?: {
          content?: string | null;
          tool_calls?: { id: string; function: { name: string; arguments: string } }[];
        };
      }[];
    };
    const message = payload.choices?.[0]?.message;
    if (!message) throw new Error("empty");
    const toolCalls = message.tool_calls ?? [];
    if (toolCalls.length === 0) {
      return {
        text: (message.content ?? "").trim() || fallback(context.locale),
        actions,
      };
    }
    convo.push(message as Record<string, unknown>);
    for (const call of toolCalls) {
      let args: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(call.function.arguments || "{}") as unknown;
        if (parsed && typeof parsed === "object") args = parsed as Record<string, unknown>;
      } catch {
        args = {};
      }
      const result = await executeOwnerTool(tenantId, context.locale, {
        name: call.function.name,
        arguments: args,
      });
      actions.push(result);
      convo.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result).slice(0, 4000),
      });
    }
  }
  return { text: fallback(context.locale), actions };
}

function fallback(locale: "ro" | "en") {
  return locale === "en"
    ? "I ran the available actions. Tell me what else you need in the panel."
    : "Am rulat acțiunile disponibile. Spuneți-mi ce mai aveți nevoie în panou.";
}

/** True when the owner is asking about Premium Services-only areas of the panel. */
export function isPremiumServicesOwnerIntent(text: string): boolean {
  return /programăr|appointment|calendar|slot|interval liber|free slot|conversa|clienț|client|customer|\blead\b|booking|rezerv/.test(
    text.toLowerCase(),
  );
}

function premiumServicesOwnerReply(locale: "ro" | "en"): OwnerLlmResult {
  const dict = dictionaryFor(locale);
  return {
    text: dict.ownerChat.premiumServicesRequired,
    actions: [premiumServicesRequiredToolResult(locale)],
  };
}

/** Keyword fallback when no OpenAI key — still executes real tools. */
async function runMockOwner(
  context: AgentContext,
  latest: string,
  tenantId: string,
  plan: string,
): Promise<OwnerLlmResult> {
  const locale = context.locale;
  const text = latest.toLowerCase();
  const premium = hasPremiumPlan(plan);
  if (!premium && isPremiumServicesOwnerIntent(latest)) {
    return premiumServicesOwnerReply(locale);
  }

  const actions: OwnerToolResult[] = [];
  const run = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await executeOwnerTool(tenantId, locale, { name, arguments: args });
    actions.push(result);
    return result;
  };

  if (/pauz|opresc? agent|pause|disable agent/.test(text)) {
    await run("set_agent_enabled", { enabled: false });
  } else if (/reporn|pornește agent|resume|enable agent|activează agent/.test(text)) {
    await run("set_agent_enabled", { enabled: true });
  } else if (premium && /programăr|appointment|calendar/.test(text)) {
    await run("list_appointments", { scope: "upcoming", limit: 8 });
  } else if (premium && /slot|interval liber|free slot/.test(text)) {
    await run("list_free_slots", { limit: 4 });
  } else if (premium && /conversa|message|mesaj/.test(text)) {
    await run("list_conversations", { limit: 8 });
  } else if (premium && /client|customer|lead/.test(text)) {
    await run("list_customers", { limit: 8 });
  } else if (/servici|service|preț|price/.test(text)) {
    await run("list_services");
  } else if (/marketing|facebook|instagram|tiktok|youtube|google ads|google_ads|brief|postare/.test(text)) {
    await run("list_marketing");
  } else if (/profil|setăr|agent|tone|ton/.test(text)) {
    await run("get_agent_profile");
  } else {
    await run("get_agent_profile");
    if (premium) {
      await run("list_appointments", { scope: "upcoming", limit: 5 });
    }
  }

  const lines = actions.map((action) => `• ${action.summary}`).join("\n");
  return {
    text:
      locale === "en"
        ? `I checked the panel with the local assistant (demo model):\n${lines}\n\nAsk for a specific change and I will apply it.`
        : `Am verificat panoul cu asistentul local (mod demonstrativ):\n${lines}\n\nCereți o modificare concretă și o aplic.`,
    actions,
  };
}

export async function completeOwnerTurn(input: {
  tenantId: string;
  context: AgentContext;
  messages: ChatTurn[];
  latest: string;
  plan: string;
}): Promise<OwnerLlmResult> {
  if (llmMode().id === "openai") {
    try {
      return await runOpenAiOwner(input.context, input.messages, input.tenantId, input.plan);
    } catch {
      return runMockOwner(input.context, input.latest, input.tenantId, input.plan);
    }
  }
  return runMockOwner(input.context, input.latest, input.tenantId, input.plan);
}
