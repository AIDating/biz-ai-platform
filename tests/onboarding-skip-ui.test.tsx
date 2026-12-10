// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Wizard } from "@/components/wizard/wizard";
import { ro } from "@/i18n/ro";

const steps = [
  { id: "plan", label: "Plan", description: "Alegeți planul.", badge: undefined, skippedLabel: "Sărit" },
  { id: "whatsapp", label: "WhatsApp", description: "Preferință.", badge: ro.onboarding.soon },
  { id: "phone", label: "Phone AI", description: "Preferință.", badge: ro.onboarding.soon },
  { id: "checkout", label: "Plată", description: "Plată." },
];

describe("wizard skip controls", () => {
  let root: Root | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    document.body.innerHTML = "";
  });

  async function render(currentId: string) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const clicks: string[] = [];
    await act(async () => {
      root?.render(
        <Wizard
          steps={steps}
          currentId={currentId}
          onSelect={() => undefined}
          canSelect={() => true}
          backLabel={ro.onboarding.back}
          nextLabel={ro.onboarding.next}
          onBack={() => clicks.push("back")}
          onNext={() => clicks.push("next")}
          showBack={currentId !== "plan"}
          progressLabel="Pasul 1 din 10"
          skipLabel={ro.onboarding.skip}
          onSkip={() => clicks.push("skip")}
          showSkip={currentId !== "checkout"}
          skipAllLabel={ro.onboarding.skipAll}
          onSkipAll={() => clicks.push("skipAll")}
          showSkipAll={currentId !== "checkout"}
          notice={currentId === "plan" ? ro.onboarding.skippedNote : undefined}
        >
          <p>step-body</p>
        </Wizard>,
      );
    });
    return { host, clicks };
  }

  it("offers skip and skip-all on a skippable step and keeps the coming-soon label", async () => {
    const { host, clicks } = await render("whatsapp");
    expect(host.textContent).toContain("În curând");
    expect(host.textContent).toContain("Sari peste tot");
    expect(host.textContent).toContain("Sari peste");
    const skipAll = [...host.querySelectorAll("button")].find((button) => button.textContent === "Sari peste tot");
    const skip = [...host.querySelectorAll("button")].find((button) => button.textContent === "Sari peste");
    await act(async () => {
      skip?.click();
      skipAll?.click();
    });
    expect(clicks).toEqual(["skip", "skipAll"]);
  });

  it("hides both skip actions on checkout", async () => {
    const { host } = await render("checkout");
    expect(host.textContent).not.toContain("Sari peste");
    expect(host.textContent).toContain("Continuă");
    expect(host.textContent).toContain("În curând");
  });
});
