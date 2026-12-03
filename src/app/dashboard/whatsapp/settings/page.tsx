import { Suspense } from "react";
import { ChannelSetupPage } from "@/components/channels/module-pages";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <ChannelSetupPage module="whatsapp" />
    </Suspense>
  );
}
