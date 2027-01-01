// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { CatalogStep } from "@/components/onboarding/steps/catalog-step";
import { ro } from "@/i18n/ro";
import { defaultOnboardingData } from "@/lib/onboarding/defaults";
import type { OnboardingData } from "@/lib/onboarding/types";

describe("catalog duration rows", () => {
  let root: Root | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    document.body.innerHTML = "";
  });

  async function render(initial: OnboardingData, errors: Record<string, string> = {}) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    let data = initial;
    const patches: OnboardingData["catalog"][] = [];
    async function draw() {
      await act(async () => {
        root?.render(
          <CatalogStep
            data={data}
            errors={errors}
            copy={ro.onboarding}
            dict={ro}
            onPatch={(section, value) => {
              if (section === "catalog") patches.push(value as OnboardingData["catalog"]);
            }}
          />,
        );
      });
    }
    await draw();
    return {
      host,
      async applyLatest() {
        const next = patches.at(-1);
        if (!next) return;
        data = { ...data, catalog: next };
        await draw();
      },
    };
  }

  it("keeps the next row's duration when an earlier service is removed", async () => {
    const data = defaultOnboardingData();
    data.catalog.items = [
      { id: "row-a", name: "Tuns", durationMin: 30, price: 80, currency: "RON", note: "" },
      { id: "row-b", name: "Vopsit", durationMin: 45, price: 120, currency: "RON", note: "" },
    ];
    const view = await render(data);
    const { host } = view;
    expect(host.querySelector<HTMLInputElement>('[data-catalog-id="row-a"] input[inputmode="numeric"]')?.value).toBe("30");
    expect(host.querySelector<HTMLInputElement>('[data-catalog-id="row-b"] input[inputmode="numeric"]')?.value).toBe("45");
    const remove = host.querySelector<HTMLButtonElement>('[data-catalog-id="row-a"] button');
    await act(async () => {
      remove?.click();
    });
    await view.applyLatest();
    expect(host.querySelector('[data-catalog-id="row-a"]')).toBeNull();
    expect(host.querySelector<HTMLInputElement>('[data-catalog-id="row-b"] input[inputmode="numeric"]')?.value).toBe("45");
  });

  it("shows the range error once and clears it as soon as the duration is valid", async () => {
    const data = defaultOnboardingData();
    data.plan.planId = "premium";
    data.catalog.items = [{ id: "row-a", name: "Tuns", durationMin: 0, price: 80, currency: "RON", note: "" }];
    const message = ro.onboarding.errors.catalog_duration_range;
    const view = await render(data, { "items.0.durationMin": "catalog_duration_range" });
    const alerts = () => [...view.host.querySelectorAll('[role="alert"]')].map((node) => node.textContent);
    expect(alerts()).toEqual([message]);
    const input = view.host.querySelector<HTMLInputElement>('input[inputmode="numeric"]');
    expect(input?.value).toBe("");
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "30");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(alerts()).toEqual([]);
    act(() => root?.unmount());
    root = null;
    document.body.innerHTML = "";
    const remounted = await render(data, {});
    expect(remounted.host.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(remounted.host.querySelector('[role="alert"]')?.textContent).toBe(message);
  });
});
