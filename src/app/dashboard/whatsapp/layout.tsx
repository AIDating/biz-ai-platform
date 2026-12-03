import { Suspense } from "react";
import { ChannelModuleLayout } from "@/components/channels/module-pages";

export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-[40vh]" />}>
      <ChannelModuleLayout module="whatsapp">{children}</ChannelModuleLayout>
    </Suspense>
  );
}
