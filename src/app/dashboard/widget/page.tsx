import { headers } from "next/headers";
import { Suspense } from "react";
import { WidgetSettingsPanel } from "@/components/widget-settings-panel";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default function WidgetPage() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <WidgetSettings />
    </Suspense>
  );
}

async function WidgetSettings() {
  const user = await requireUser();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:43123";
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  const origin = `${proto}://${host}`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-4xl">{dict.widgetPage.title}</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{dict.widgetPage.subtitle}</p>
      </div>
      <WidgetSettingsPanel origin={origin} publicKey={user.publicKey} locale={locale} copy={dict.widgetPage} />
    </div>
  );
}
