import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/i18n";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <AutomationsLink />
    </Suspense>
  );
}

async function AutomationsLink() {
  const dict = await getDictionary();
  return (
    <div className="cc-glass max-w-3xl space-y-4 rounded-2xl p-5">
      <h2 className="font-display text-3xl">{dict.whatsapp.sections.automations.title}</h2>
      <p className="text-muted-foreground">{dict.notifications.automationsBody}</p>
      <Button asChild>
        <Link href="/dashboard/notificari">{dict.notifications.openFromWhatsApp}</Link>
      </Button>
    </div>
  );
}
