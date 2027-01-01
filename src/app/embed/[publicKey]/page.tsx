import { Suspense } from "react";
import { ChatPanel } from "@/components/chat-panel";
import { dictionaryFor, getLocale, type Locale } from "@/i18n";
import { planAllowsPublicWidget } from "@/lib/billing";
import { findTenantByPublicKey } from "@/lib/tenants";
import { parseWidgetTheme } from "@/lib/widget-theme";

export const instant = false;

export default function EmbedPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicKey: string }>;
  searchParams: Promise<{ lang?: string; theme?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-dvh bg-[#fffdf8]" />}>
      <Embed params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Embed({
  params,
  searchParams,
}: {
  params: Promise<{ publicKey: string }>;
  searchParams: Promise<{ lang?: string; theme?: string }>;
}) {
  const [{ publicKey }, query, cookieLocale] = await Promise.all([params, searchParams, getLocale()]);
  const locale: Locale = query.lang === "en" || query.lang === "ro" ? query.lang : cookieLocale;
  const theme = parseWidgetTheme(query.theme);
  const dict = dictionaryFor(locale);
  const tenant = await findTenantByPublicKey(publicKey);
  if (!tenant || !planAllowsPublicWidget(tenant.subscriptionPlan)) {
    return (
      <p
        className={
          theme === "dark"
            ? "rl-chat-dark grid h-dvh place-items-center px-6 text-center text-sm"
            : "grid h-dvh place-items-center px-6 text-center text-sm"
        }
      >
        {dict.chat.unavailable}
      </p>
    );
  }
  return (
    <div className={theme === "dark" ? "rl-chat-dark h-dvh" : "h-dvh"}>
      <ChatPanel publicKey={publicKey} copy={dict.chat} locale={locale} theme={theme} />
    </div>
  );
}
