"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { createBoundaryModel, failBoundary, retryBoundary, type BoundaryModel } from "@/lib/onboarding/boundary-state";
import { failureFrom, type StepFailure } from "@/lib/onboarding/log-events";
import type { Dictionary } from "@/i18n/ro";

type Props = {
  copy: Dictionary["onboarding"]["boundary"];
  children: ReactNode;
  onFailure: (failure: StepFailure) => void;
  onRetry: () => void;
  onReset: () => void;
};

type State = { model: BoundaryModel };

/** Isolates one wizard step. A render error here does not unmount the stepper. */
export class StepErrorBoundary extends Component<Props, State> {
  state: State = { model: createBoundaryModel() };

  static getDerivedStateFromError(error: Error): State {
    return { model: failBoundary(createBoundaryModel(), failureFrom(error)) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const failure = failureFrom(error, info.componentStack ?? "");
    this.setState((current) => ({ model: failBoundary(current.model, failure) }));
    this.props.onFailure(failure);
  }

  private retry = () => {
    this.props.onRetry();
    this.setState((current) => ({ model: retryBoundary(current.model) }));
  };

  render() {
    const { model } = this.state;
    if (model.phase === "failed" && model.failure) {
      const { copy, onReset } = this.props;
      return (
        <div role="alert" className="rounded-lg border border-[#e10600] bg-[rgba(225,6,0,0.14)] p-4">
          <p className="font-medium text-white">{copy.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{copy.body}</p>
          <p className="mt-2 text-xs text-muted-foreground">{model.failure.errorCode}</p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={this.retry} className="h-10 rounded-md bg-[#e10600] px-3 text-sm text-white">
              {copy.retry}
            </button>
            <button type="button" onClick={onReset} className="h-10 rounded-md border border-white/16 bg-white/[0.04] px-3 text-sm text-white">
              {copy.reset}
            </button>
          </div>
        </div>
      );
    }
    return <div key={model.attempt}>{this.props.children}</div>;
  }
}
