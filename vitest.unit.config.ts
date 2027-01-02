import path from "node:path";
import { defineConfig } from "vitest/config";

/** Unit tests that do not need Postgres (no setupFiles / db push). */
export default defineConfig({
  test: {
    environment: "node",
    include: [
      "tests/secret-crypto.test.ts",
      "tests/admin-platform.test.ts",
      "tests/services-fx.test.ts",
      "tests/service-currency.test.ts",
      "tests/marketing-youtube.test.ts",
      "tests/marketing-google-ads.test.ts",
      "tests/marketing-analytics.test.ts",
      "tests/subscription-plans.test.ts",
      "tests/ai-studio-kling.test.ts",
      "tests/landing-copy.test.ts",
      "tests/bnr-rate.test.ts",
      "tests/worker-booking.test.ts",
      "tests/worker-role.test.ts",
      "tests/reception-etapa1.test.ts",
      "tests/reception-pr2a.test.ts",
      "tests/clients-crm.test.ts",
      "tests/notifications.test.ts",
      "tests/inbox-unit.test.ts",
      "tests/service-duration.test.ts",
      "tests/stay-duration.test.ts",
      "tests/channel-modules-nav.test.ts",
      "tests/plans-business-store-premium-services.test.ts",
      "tests/plan-feature-gates.test.ts",
      "tests/onboarding-wizard.test.ts",
      "tests/onboarding-logs.test.ts",
      "tests/onboarding-boundary.test.tsx",
      "tests/onboarding-skip-ui.test.tsx",
      "tests/catalog-step.test.tsx",
      "tests/channel-byok-unit.test.ts",
      "tests/channel-phone-setup-unit.test.ts",
      "tests/phone-easy-connect-ui.test.tsx",
      "tests/owner-chat.test.ts",
      "tests/widget-theme.test.ts",
      "tests/dashboard-owner-chat-ui.test.ts",
      "tests/monitoring-scrub.test.ts",
      "tests/health-route.test.ts",
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "server-only": path.resolve(__dirname, "./node_modules/server-only/empty.js"),
    },
  },
});
