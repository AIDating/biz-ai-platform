import Link from "next/link";
import { Suspense } from "react";
import { CommandCenterCards } from "@/components/dashboard/command-center-cards";
import { TodayBoardPanel } from "@/components/today-board";
import { Button } from "@/components/ui/button";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { loadCommandCenter } from "@/lib/command-center";
import { loadTodayBoard } from "@/lib/today";

export const instant = false;

function greetingName(name: string) {
  const stripped = name.replace(/^(dr\.?|dra\.?|mr\.?|mrs\.?|ms\.?)\s+/i, "").trim();
  return stripped.split(/\s+/)[0] || name;
}

export default function OverviewPage() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const user = await requireUser();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const data = await loadCommandCenter(user.tenantId);
  const todayBoard = data.premium ? await loadTodayBoard(user.tenantId, locale) : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">{dict.dash.commandKicker}</p>
        <h1 className="mt-2 font-display text-4xl">{dict.dash.hello.replaceAll("{name}", greetingName(user.name))}</h1>
        <p className="mt-2 text-muted-foreground">{data.agentEnabled ? dict.dash.agentOn : dict.dash.agentOff}</p>
      </div>
      <section className="cc-glass rounded-2xl border-t-2 border-t-[#E10600] p-5">
        <h2 className="font-display text-2xl">{dict.dash.continueSetup}</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{dict.dash.continueSetupBody}</p>
        <Button asChild className="mt-4" variant="brass">
          <Link href="/onboarding">{dict.dash.continueSetup}</Link>
        </Button>
      </section>
      <TodayBoardPanel board={todayBoard} dict={dict} premium={data.premium} />
      <CommandCenterCards copy={dict.dash} locale={locale} data={data} dict={dict} />
    </div>
  );
}
