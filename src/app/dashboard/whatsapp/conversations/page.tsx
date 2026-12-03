import { Suspense } from "react";
import { ChannelSectionPage } from "@/components/channels/module-pages";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <ChannelSectionPage module="whatsapp" section="conversations" />
    </Suspense>
  );
}
