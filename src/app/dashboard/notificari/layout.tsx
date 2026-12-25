import { Suspense } from "react";
import { PremiumServicesGate } from "@/components/plans/plan-gate";

export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-[40vh]" />}>
      <PremiumServicesGate>{children}</PremiumServicesGate>
    </Suspense>
  );
}
