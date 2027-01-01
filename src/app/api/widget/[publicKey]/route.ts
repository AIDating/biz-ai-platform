import { NextResponse } from "next/server";
import { publicWidgetPlanError } from "@/lib/billing";
import { handleInbound } from "@/lib/chat";
import { formatFxLine, formatServiceLine, serviceMoney } from "@/lib/fx";
import { quoteServices } from "@/lib/fx-rate";
import { dictionaryFor, type Locale } from "@/i18n";
import { llmMode } from "@/lib/llm";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { tenantDb } from "@/lib/tenant-db";
import { findTenantByPublicKey } from "@/lib/tenants";
import { chatBodySchema } from "@/lib/validators";

type RouteContext = { params: Promise<{ publicKey: string }> };

/** Widget keys are browser UUIDs. `wa-` / `phone-` belong to WhatsApp and Phone AI visitors. */
function isPublicWidgetVisitorKey(value: string) {
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(value)) return false;
  return !/^(?:wa|phone)-/i.test(value);
}

export async function GET(request: Request, context: RouteContext) {
  const { publicKey } = await context.params;
  const limited = rateLimit(`widget-read:${clientIp(request)}:${publicKey}`, 60, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const tenant = await findTenantByPublicKey(publicKey);
  if (!tenant) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const denied = publicWidgetPlanError(tenant.subscriptionPlan);
  if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status });
  const db = tenantDb(tenant.id);
  const agent = await db.agentProfile.findFirst();
  if (!agent) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const url = new URL(request.url);
  const locale: Locale = url.searchParams.get("locale") === "en" ? "en" : "ro";
  const visitorKey = url.searchParams.get("visitorKey") ?? "";
  let messages: { id: string; role: string; content: string; createdAt: string }[] = [];
  let visitor = { name: "", phone: "", email: "" };
  if (isPublicWidgetVisitorKey(visitorKey)) {
    const row = await db.visitor.findFirst({ where: { anonKey: visitorKey } });
    if (row) {
      visitor = { name: row.name, phone: row.phone, email: row.email };
      const conversation = await db.conversation.findFirst({
        where: { visitorId: row.id, channel: "web_widget", status: { in: ["open", "handed_over"] } },
        orderBy: { lastMessageAt: "desc" },
      });
      if (conversation) {
        const rows = (
          await db.message.findMany({
            where: { conversationId: conversation.id },
            orderBy: { createdAt: "desc" },
            take: 40,
          })
        ).reverse();
        messages = rows.map((message) => ({
          id: message.id,
          role: message.role,
          content: message.content,
          createdAt: message.createdAt.toISOString(),
        }));
      }
    }
  }

  const quoted = await quoteServices(agent.servicesJson, locale);
  const dict = dictionaryFor(locale);
  const services = quoted.services.map((service) => ({
    name: service.name,
    priceLabel: serviceMoney(service, locale, quoted.quote.ronPerGbp).label,
    label: formatServiceLine(service, locale, quoted.quote.ronPerGbp),
  }));
  return NextResponse.json({
    config: {
      businessName: agent.businessName,
      greeting: agent.greeting,
      enabled: agent.enabled,
      mock: llmMode().id === "mock",
      services,
      fxCaption: services.some((service) => service.priceLabel) ? formatFxLine(quoted.quote, locale, dict.fx) : "",
    },
    messages,
    visitor,
  });
}

export async function POST(request: Request, context: RouteContext) {
  const { publicKey } = await context.params;
  const ip = clientIp(request);
  const limited = rateLimit(`widget-post:${ip}:${publicKey}`, 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  const tenant = await findTenantByPublicKey(publicKey);
  if (!tenant) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const denied = publicWidgetPlanError(tenant.subscriptionPlan);
  if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const parsed = chatBodySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!isPublicWidgetVisitorKey(parsed.data.visitorKey)) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  if (!parsed.data.message.trim() && !parsed.data.slotStartsAt && !parsed.data.contact && !parsed.data.workerId) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const locale = parsed.data.locale === "en" ? "en" : "ro";
  const result = await handleInbound({
    tenantId: tenant.id,
    channel: "web_widget",
    visitorKey: parsed.data.visitorKey,
    text: parsed.data.message,
    slotStartsAt: parsed.data.slotStartsAt,
    workerId: parsed.data.workerId || null,
    day: parsed.data.day || null,
    durationMinutes: parsed.data.durationMinutes,
    stayDays: parsed.data.stayDays,
    locale,
    contact: parsed.data.contact,
  });
  return NextResponse.json(result);
}
