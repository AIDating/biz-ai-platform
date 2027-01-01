"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { appendOnboardingLogsAction, prepareCheckoutAction, saveOnboardingAction } from "@/app/onboarding/actions";
import { StepErrorBoundary } from "@/components/onboarding/step-error-boundary";
import { AgentStep } from "@/components/onboarding/steps/agent-step";
import { BusinessStep } from "@/components/onboarding/steps/business-step";
import { CatalogStep } from "@/components/onboarding/steps/catalog-step";
import { CheckoutStep } from "@/components/onboarding/steps/checkout-step";
import { HoursStep } from "@/components/onboarding/steps/hours-step";
import { MarketingStep } from "@/components/onboarding/steps/marketing-step";
import { PhoneStep } from "@/components/onboarding/steps/phone-step";
import { PlanStep } from "@/components/onboarding/steps/plan-step";
import { WebsiteStep } from "@/components/onboarding/steps/website-step";
import { WhatsappStep } from "@/components/onboarding/steps/whatsapp-step";
import { Wizard } from "@/components/wizard/wizard";
import type { Dictionary } from "@/i18n/ro";
import type { CheckoutHandoffResult } from "@/lib/onboarding/checkout";
import { buildStepErrorEvent, failureFrom, type OnboardingLogEvent, type StepFailure } from "@/lib/onboarding/log-events";
import {
  createCorrelationId,
  createRequestId,
  createSessionKey,
  chooseResume,
  readStoredProgress,
  writeStoredProgress,
  type PersistedOnboarding,
} from "@/lib/onboarding/persistence";
import { createOnboardingState, onboardingReducer } from "@/lib/onboarding/reducer";
import { validateStep } from "@/lib/onboarding/schemas";
import { isSkippableStep, isStepSkipped, remainingSkippableSteps } from "@/lib/onboarding/skips";
import {
  ONBOARDING_ACTIONS,
  ONBOARDING_STEP_IDS,
  STEP_COMPONENT_PATHS,
  isComingSoonStep,
  nextStepId,
  stepIndex,
  type OnboardingData,
  type OnboardingStepId,
} from "@/lib/onboarding/types";

export function RedlineOnboarding({
  dict,
  initial,
  snippet,
}: {
  dict: Dictionary;
  initial: PersistedOnboarding;
  snippet: string;
}) {
  const copy = dict.onboarding;
  const router = useRouter();
  const [serverInitial] = useState(initial);
  const [state, dispatch] = useReducer(
    onboardingReducer,
    createOnboardingState({
      stepId: initial.stepId,
      furthestId: initial.furthestId,
      data: initial.data,
      status: initial.status,
      skips: initial.skips,
    }),
  );
  const [sessionKey, setSessionKey] = useState(initial.sessionKey);
  const [correlationId, setCorrelationId] = useState(initial.correlationId);
  const [ready, setReady] = useState(false);
  const [stored, setStored] = useState<"database" | "local" | "idle">("idle");
  const [handoff, setHandoff] = useState<CheckoutHandoffResult | null>(null);
  const [pending, setPending] = useState(false);
  const [boundaryNonce, setBoundaryNonce] = useState(0);
  const queue = useRef<OnboardingLogEvent[]>([]);
  const revisionRef = useRef(initial.revision);
  const holdSave = useRef(false);
  const tenantId = initial.tenantId;
  const sessionRef = useRef({
    sessionKey: initial.sessionKey,
    correlationId: initial.correlationId,
    stepId: initial.stepId,
    data: initial.data,
    furthestId: initial.furthestId,
    status: initial.status,
    skips: initial.skips,
  });

  function progressNow(): PersistedOnboarding {
    return {
      version: 1,
      tenantId,
      revision: revisionRef.current,
      sessionKey: sessionRef.current.sessionKey,
      correlationId: sessionRef.current.correlationId,
      stepId: sessionRef.current.stepId,
      furthestId: sessionRef.current.furthestId,
      status: sessionRef.current.status,
      data: sessionRef.current.data,
      skips: sessionRef.current.skips,
      updatedAt: new Date().toISOString(),
    };
  }

  function stamp<T extends OnboardingLogEvent>(event: T): T {
    return {
      ...event,
      occurredAt: new Date().toISOString(),
      correlationId: sessionRef.current.correlationId,
      sessionKey: sessionRef.current.sessionKey,
      userId: "",
      tenantId: "",
    };
  }

  function emit(event: OnboardingLogEvent) {
    if (!sessionRef.current.sessionKey || !sessionRef.current.correlationId) return;
    queue.current.push(stamp(event));
  }

  useEffect(() => {
    const local = readStoredProgress(window.localStorage, serverInitial.tenantId);
    const chosen = chooseResume(serverInitial, local, serverInitial.tenantId) ?? serverInitial;
    const nextSession = chosen.sessionKey || createSessionKey();
    const nextCorrelation = chosen.correlationId || createCorrelationId();
    revisionRef.current = chosen.revision;
    sessionRef.current = {
      sessionKey: nextSession,
      correlationId: nextCorrelation,
      stepId: chosen.stepId,
      furthestId: chosen.furthestId,
      data: chosen.data,
      status: chosen.status,
      skips: chosen.skips,
    };
    // localStorage is read after mount so the server render and the first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSessionKey(nextSession);
    setCorrelationId(nextCorrelation);
    dispatch({
      type: "hydrate",
      stepId: chosen.stepId,
      furthestId: chosen.furthestId,
      data: chosen.data,
      status: chosen.status,
      skips: chosen.skips,
    });
    setReady(true);
  }, [serverInitial]);

  useEffect(() => {
    sessionRef.current = {
      sessionKey,
      correlationId,
      stepId: state.stepId,
      furthestId: state.furthestId,
      data: state.data,
      status: state.status,
      skips: state.skips,
    };
  }, [sessionKey, correlationId, state]);

  useEffect(() => {
    if (!ready || !sessionKey || !correlationId || holdSave.current) return;
    const progress: PersistedOnboarding = {
      version: 1,
      tenantId,
      revision: revisionRef.current,
      sessionKey,
      correlationId,
      stepId: state.stepId,
      furthestId: state.furthestId,
      status: state.status,
      data: state.data,
      skips: state.skips,
      updatedAt: new Date().toISOString(),
    };
    writeStoredProgress(window.localStorage, progress);
    let cancelled = false;
    const handle = window.setTimeout(() => {
      void saveOnboardingAction({ progress, requestId: createRequestId() }).then(async (result) => {
        if (cancelled) return;
        if (result.stale) {
          revisionRef.current = result.revision;
          const latest = sessionRef.current;
          const retry = await saveOnboardingAction({
            progress: {
              version: 1,
              tenantId,
              revision: revisionRef.current,
              sessionKey: latest.sessionKey,
              correlationId: latest.correlationId,
              stepId: latest.stepId,
              furthestId: latest.furthestId,
              status: latest.status,
              data: latest.data,
              skips: latest.skips,
              updatedAt: new Date().toISOString(),
            },
            requestId: createRequestId(),
          });
          if (cancelled) return;
          if (!retry.stale) revisionRef.current = retry.revision;
          setStored(retry.stored);
          return;
        }
        revisionRef.current = result.revision;
        setStored(result.stored);
      });
    }, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [ready, sessionKey, correlationId, state, tenantId]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (queue.current.length === 0) return;
      const batch = queue.current.splice(0, 20);
      void appendOnboardingLogsAction(batch);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  function onPatch<K extends keyof OnboardingData>(section: K, value: OnboardingData[K]) {
    dispatch({ type: "patch", section, value });
  }

  function logFailure(failure: StepFailure, action: string, requestId: string) {
    emit(
      stamp(
        buildStepErrorEvent({
          context: {
            occurredAt: new Date().toISOString(),
            correlationId,
            sessionKey,
            userId: "",
            tenantId: "",
            stepId: state.stepId,
          },
          failure,
          componentPath: STEP_COMPONENT_PATHS[state.stepId],
          action,
          requestId,
          stateSnapshot: state.data,
        }),
      ),
    );
  }

  async function runCheckout() {
    setPending(true);
    const requestId = createRequestId();
    try {
      const result = await prepareCheckoutAction({ progress: progressNow(), requestId });
      if (!result.ok) {
        if (result.errorCode === "stale") revisionRef.current = result.revision;
        dispatch({ type: "setErrors", errors: result.errors });
        if (result.stepId && stepIndex(result.stepId) <= stepIndex(state.stepId)) {
          dispatch({ type: "goto", stepId: result.stepId });
        }
        return;
      }
      revisionRef.current = result.revision;
      setHandoff(result.handoff);
      setStored(result.stored);
      dispatch({ type: "markReady" });
    } catch (error) {
      logFailure(failureFrom(error), ONBOARDING_ACTIONS.checkout, requestId);
    } finally {
      setPending(false);
    }
  }

  async function saveProgress(progress: PersistedOnboarding) {
    writeStoredProgress(window.localStorage, progress);
    const result = await saveOnboardingAction({ progress, requestId: createRequestId() });
    if (result.stale) {
      revisionRef.current = result.revision;
      const retry = await saveOnboardingAction({
        progress: { ...progress, revision: result.revision, updatedAt: new Date().toISOString() },
        requestId: createRequestId(),
      });
      if (!retry.stale) revisionRef.current = retry.revision;
      setStored(retry.stored);
      return;
    }
    revisionRef.current = result.revision;
    setStored(result.stored);
  }

  function handleSkip() {
    if (!isSkippableStep(state.stepId)) return;
    const at = new Date().toISOString();
    const next = onboardingReducer(state, { type: "skip", at });
    if (next === state) return;
    emit(
      stamp({
        type: "step.skip",
        severity: "info",
        occurredAt: "",
        correlationId: "",
        sessionKey: "",
        userId: "",
        tenantId: "",
        stepId: state.stepId,
        action: ONBOARDING_ACTIONS.skip,
        fromStepId: state.stepId,
        toStepId: next.stepId,
        skippedAt: at,
        validation: "skipped",
      }),
    );
    dispatch({ type: "skip", at });
  }

  async function handleSkipAll() {
    if (!isSkippableStep(state.stepId)) return;
    const at = new Date().toISOString();
    const next = onboardingReducer(state, { type: "skipAll", at });
    if (next === state) return;
    const skippedStepIds = remainingSkippableSteps(state.stepId);
    emit(
      stamp({
        type: "step.skipAll",
        severity: "info",
        occurredAt: "",
        correlationId: "",
        sessionKey: "",
        userId: "",
        tenantId: "",
        stepId: state.stepId,
        action: ONBOARDING_ACTIONS.skipAll,
        fromStepId: state.stepId,
        toStepId: "checkout",
        skippedStepIds,
        skipAllAt: at,
        validation: "skipped",
      }),
    );
    holdSave.current = true;
    setPending(true);
    dispatch({ type: "skipAll", at });
    try {
      await saveProgress({
        version: 1,
        tenantId,
        revision: revisionRef.current,
        sessionKey: sessionRef.current.sessionKey,
        correlationId: sessionRef.current.correlationId,
        stepId: next.stepId,
        furthestId: next.furthestId,
        status: next.status,
        data: next.data,
        skips: next.skips,
        updatedAt: at,
      });
    } catch (error) {
      logFailure(failureFrom(error), ONBOARDING_ACTIONS.skipAll, createRequestId());
      writeStoredProgress(window.localStorage, {
        version: 1,
        tenantId,
        revision: revisionRef.current,
        sessionKey: sessionRef.current.sessionKey,
        correlationId: sessionRef.current.correlationId,
        stepId: next.stepId,
        furthestId: next.furthestId,
        status: next.status,
        data: next.data,
        skips: next.skips,
        updatedAt: at,
      });
    } finally {
      const batch = queue.current.splice(0, 20);
      if (batch.length > 0) {
        try {
          await appendOnboardingLogsAction(batch);
        } catch {
          queue.current.unshift(...batch);
        }
      }
      setPending(false);
      router.push("/dashboard");
    }
  }

  function handleNext() {
    const result = validateStep(state.stepId, state.data);
    emit(
      stamp({
        type: "step.validation",
        severity: result.ok ? "info" : "warn",
        occurredAt: "",
        correlationId: "",
        sessionKey: "",
        userId: "",
        tenantId: "",
        stepId: state.stepId,
        validation: result.ok ? "passed" : "failed",
        fieldErrors: result.ok ? {} : result.errors,
      }),
    );
    if (!result.ok) {
      dispatch({ type: "setErrors", errors: result.errors });
      emit(
        stamp({
          type: "step.transition",
          severity: "info",
          occurredAt: "",
          correlationId: "",
          sessionKey: "",
          userId: "",
          tenantId: "",
          stepId: state.stepId,
          transition: "next",
          fromStepId: state.stepId,
          toStepId: state.stepId,
          validation: "failed",
        }),
      );
      return;
    }
    emit(
      stamp({
        type: "step.submit",
        severity: "info",
        occurredAt: "",
        correlationId: "",
        sessionKey: "",
        userId: "",
        tenantId: "",
        stepId: state.stepId,
        action: state.stepId === "checkout" ? ONBOARDING_ACTIONS.checkout : ONBOARDING_ACTIONS.save,
        data: state.data[state.stepId],
      }),
    );
    if (state.stepId === "checkout") {
      void runCheckout();
      return;
    }
    const toStepId = nextStepId(state.stepId);
    if (!toStepId) return;
    emit(
      stamp({
        type: "step.transition",
        severity: "info",
        occurredAt: "",
        correlationId: "",
        sessionKey: "",
        userId: "",
        tenantId: "",
        stepId: toStepId,
        transition: "next",
        fromStepId: state.stepId,
        toStepId,
        validation: "passed",
      }),
    );
    dispatch({ type: "next" });
  }

  function handleBack() {
    const index = stepIndex(state.stepId);
    const toStepId = ONBOARDING_STEP_IDS[index - 1];
    if (!toStepId) return;
    emit(
      stamp({
        type: "step.transition",
        severity: "info",
        occurredAt: "",
        correlationId: "",
        sessionKey: "",
        userId: "",
        tenantId: "",
        stepId: toStepId,
        transition: "back",
        fromStepId: state.stepId,
        toStepId,
        validation: "skipped",
      }),
    );
    dispatch({ type: "back" });
  }

  function handleSelect(id: string) {
    if (!ONBOARDING_STEP_IDS.includes(id as OnboardingStepId)) return;
    const stepId = id as OnboardingStepId;
    if (stepIndex(stepId) > stepIndex(state.stepId)) return;
    emit(
      stamp({
        type: "step.transition",
        severity: "info",
        occurredAt: "",
        correlationId: "",
        sessionKey: "",
        userId: "",
        tenantId: "",
        stepId,
        transition: "goto",
        fromStepId: state.stepId,
        toStepId: stepId,
        validation: "skipped",
      }),
    );
    dispatch({ type: "goto", stepId });
  }

  function resetStep() {
    emit(
      stamp({
        type: "step.transition",
        severity: "info",
        occurredAt: "",
        correlationId: "",
        sessionKey: "",
        userId: "",
        tenantId: "",
        stepId: state.stepId,
        transition: "reset",
        fromStepId: state.stepId,
        toStepId: state.stepId,
        validation: "skipped",
      }),
    );
    dispatch({ type: "resetSection", section: state.stepId });
    setBoundaryNonce((value) => value + 1);
  }

  const steps = ONBOARDING_STEP_IDS.map((id) => ({
    id,
    label: copy.steps[id].label,
    description: copy.steps[id].description,
    badge: isComingSoonStep(id) ? copy.soon : undefined,
    skippedLabel: isStepSkipped(state.skips, id) ? copy.skipped : undefined,
  }));
  const stepProps = { data: state.data, errors: state.errors, copy, dict, onPatch };
  let body = <PlanStep {...stepProps} />;
  if (state.stepId === "business") body = <BusinessStep {...stepProps} />;
  if (state.stepId === "catalog") body = <CatalogStep {...stepProps} />;
  if (state.stepId === "agent") body = <AgentStep {...stepProps} />;
  if (state.stepId === "hours") body = <HoursStep {...stepProps} />;
  if (state.stepId === "marketing") body = <MarketingStep {...stepProps} />;
  if (state.stepId === "website") body = <WebsiteStep {...stepProps} snippet={snippet} />;
  if (state.stepId === "whatsapp") body = <WhatsappStep {...stepProps} />;
  if (state.stepId === "phone") body = <PhoneStep {...stepProps} />;
  if (state.stepId === "checkout") body = <CheckoutStep {...stepProps} handoff={handoff} />;

  const savedLabel = stored === "database" ? copy.savedAccount : stored === "local" ? copy.savedBrowser : "";

  return (
    <Wizard
      steps={steps}
      currentId={state.stepId}
      onSelect={handleSelect}
      canSelect={(id) => stepIndex(id as OnboardingStepId) <= stepIndex(state.stepId)}
      backLabel={copy.back}
      nextLabel={pending ? copy.checkout.working : state.stepId === "checkout" ? copy.checkout.prepare : copy.next}
      onBack={handleBack}
      onNext={handleNext}
      showBack={state.stepId !== "plan"}
      pending={pending}
      progressLabel={copy.stepOf
        .replaceAll("{current}", String(stepIndex(state.stepId) + 1))
        .replaceAll("{total}", String(ONBOARDING_STEP_IDS.length))}
      savedLabel={savedLabel}
      notice={isStepSkipped(state.skips, state.stepId) ? copy.skippedNote : undefined}
      skipLabel={copy.skip}
      onSkip={handleSkip}
      showSkip={isSkippableStep(state.stepId)}
      skipAllLabel={copy.skipAll}
      onSkipAll={() => void handleSkipAll()}
      showSkipAll={isSkippableStep(state.stepId)}
    >
      <StepErrorBoundary
        key={`${state.stepId}:${boundaryNonce}`}
        copy={copy.boundary}
        onFailure={(failure) => logFailure(failure, ONBOARDING_ACTIONS.render, createRequestId())}
        onRetry={() => {
          emit(
            stamp({
              type: "step.transition",
              severity: "info",
              occurredAt: "",
              correlationId: "",
              sessionKey: "",
              userId: "",
              tenantId: "",
              stepId: state.stepId,
              transition: "retry",
              fromStepId: state.stepId,
              toStepId: state.stepId,
              validation: "skipped",
            }),
          );
        }}
        onReset={resetStep}
      >
        {body}
      </StepErrorBoundary>
      <p className="mt-4 text-sm">
        <Link href="/dashboard" className="text-[#c5cddd] underline">
          {copy.later}
        </Link>
      </p>
    </Wizard>
  );
}
