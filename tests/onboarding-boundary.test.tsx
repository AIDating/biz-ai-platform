// @vitest-environment happy-dom
import { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StepErrorBoundary } from "@/components/onboarding/step-error-boundary";
import type { Dictionary } from "@/i18n/ro";
import { failureFrom, type StepFailure } from "@/lib/onboarding/log-events";

const copy = {
  title: "Acest pas a întâmpinat o eroare",
  body: "Restul configurării rămâne deschis.",
  retry: "Încearcă din nou",
  reset: "Resetează pasul",
} as Dictionary["onboarding"]["boundary"];

function Boom({ fail }: { fail: boolean }) {
  if (fail) throw new Error("plan_step_failed");
  return <p>plan-ok</p>;
}

describe("per-step error boundary", () => {
  let root: Root | null = null;

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("catches a step failure, keeps the surrounding chrome, and supports retry and reset", async () => {
    const failures: StepFailure[] = [];
    const resets: string[] = [];
    const retries: string[] = [];
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    function Harness() {
      const [fail, setFail] = useState(true);
      return (
        <div>
          <p>chrome</p>
          <StepErrorBoundary
            copy={copy}
            onFailure={(failure) => {
              failures.push(failure);
            }}
            onRetry={() => {
              retries.push("retry");
              setFail(false);
            }}
            onReset={() => {
              resets.push("reset");
            }}
          >
            <Boom fail={fail} />
          </StepErrorBoundary>
        </div>
      );
    }

    await act(async () => {
      root?.render(<Harness />);
    });

    expect(host.textContent).toContain("chrome");
    expect(host.textContent).toContain(copy.title);
    expect(host.textContent).not.toContain("plan-ok");
    expect(failures[0]?.message).toBe("plan_step_failed");
    expect(failureFrom(Object.assign(new Error("plan_step_failed"), { code: "plan_step_failed" })).errorCode).toBe(
      "plan_step_failed",
    );

    const retry = [...host.querySelectorAll("button")].find((button) => button.textContent === copy.retry);
    await act(async () => {
      retry?.click();
    });
    expect(retries).toEqual(["retry"]);
    expect(host.textContent).toContain("plan-ok");
    expect(host.textContent).toContain("chrome");

    await act(async () => {
      root?.render(
        <div>
          <p>chrome</p>
          <StepErrorBoundary
            copy={copy}
            onFailure={(failure) => {
              failures.push(failure);
            }}
            onRetry={() => undefined}
            onReset={() => {
              resets.push("reset");
            }}
          >
            <Boom fail />
          </StepErrorBoundary>
        </div>,
      );
    });
    const reset = [...host.querySelectorAll("button")].find((button) => button.textContent === copy.reset);
    await act(async () => {
      reset?.click();
    });
    expect(resets).toEqual(["reset"]);
  });
});
