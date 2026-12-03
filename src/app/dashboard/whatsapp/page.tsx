import { Suspense } from "react";
import { ChannelOverview } from "@/components/channels/module-pages";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <ChannelOverview module="whatsapp" />
    </Suspense>
  );
}
