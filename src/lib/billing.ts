/**
 * RedLine platform plans. Prices are monthly, in pence, GBP.
 * Stored ids stay `business` and `premium` for compatibility:
 * - `business` is displayed as "RedLine Business Store" (£99), for businesses that sell products.
 * - `premium` is displayed as "RedLine Premium Services" (£199), for businesses that sell services.
 * The legacy `start` id (£49) is no longer sold and is treated as Business Store in code.
 */
export const PLAN_MONTHLY_PENCE = {
  business: 9900,
  premium: 19900,
} as const;

/** Plan ids that can be assigned (signup, admin). */
export const PLAN_IDS = ["business", "premium"] as const;
/** Legacy ids still present in older rows. */
export const LEGACY_PLAN_IDS = ["start"] as const;
export const SUBSCRIPTION_STATUSES = ["active", "trial", "suspended"] as const;
export const PAYMENT_STATUSES = ["succeeded", "due", "failed"] as const;

export type PlanId = (typeof PLAN_IDS)[number];
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type BusinessFilter = {
  status: "all" | SubscriptionStatus;
  query: string;
};

export type PaymentFilter = {
  status: "all" | PaymentStatus;
  tenantId: string;
};

export type StatusCounts = {
  total: number;
  active: number;
  trial: number;
  suspended: number;
};

export type PaymentSummary = {
  collectedPence: number;
  dueCount: number;
  failedCount: number;
};

/** What the business sells, chosen at signup. */
export const BUSINESS_TYPES = ["products", "services"] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

/** products → Business Store (`business`), services → Premium Services (`premium`). */
export function planForBusinessType(type: BusinessType): PlanId {
  return type === "services" ? "premium" : "business";
}

/**
 * Maps any stored plan value to one of the two current plans.
 * Legacy `start` and unknown values become Business Store (`business`).
 */
export function normalizePlan(plan: string | null | undefined): PlanId {
  return plan === "premium" ? "premium" : "business";
}

/** Monthly price for a stored plan. Legacy `start` is priced as Business Store (£99). */
export function priceForPlan(plan: string): number {
  return PLAN_MONTHLY_PENCE[normalizePlan(plan)];
}

/**
 * Premium Services (`premium`) unlocks the customer, conversation, booking,
 * website widget, WhatsApp and Phone AI sections. AI Studio and Marketing are in both plans.
 */
export function hasPremiumPlan(plan: string): boolean {
  return plan === "premium";
}

/** True for Business Store, legacy Start, or any other non-Premium plan id. */
export function isNonPremiumPlan(plan: string): boolean {
  return !hasPremiumPlan(plan);
}

/** Dashboard sections that exist only on Premium Services. */
export const PREMIUM_SERVICES_PATHS = [
  "/dashboard/clienti",
  "/dashboard/conversatii",
  "/dashboard/programari",
  "/dashboard/widget",
  "/dashboard/whatsapp",
  "/dashboard/phone-ai",
  "/dashboard/notificari",
] as const;

/** True when a dashboard path belongs to a Premium Services-only section (including nested routes). */
export function isPremiumServicesPath(pathname: string): boolean {
  return PREMIUM_SERVICES_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Whether a tenant on the stored `plan` may open the given dashboard path. */
export function planAllowsDashboardPath(plan: string, pathname: string): boolean {
  return hasPremiumPlan(plan) || !isPremiumServicesPath(pathname);
}

/** Owner-chat tools that exist only on Premium Services (appointments, conversations, customers, availability). */
export const PREMIUM_SERVICES_OWNER_TOOLS = [
  "list_conversations",
  "get_conversation",
  "set_conversation_status",
  "list_appointments",
  "create_appointment",
  "set_appointment_status",
  "reschedule_appointment",
  "list_free_slots",
  "list_customers",
  "update_customer_note",
] as const;

/** Customer-facing booking tools used by the public widget and other inbound channels. */
export const VISITOR_BOOKING_TOOLS = ["save_lead", "list_slots", "book_appointment"] as const;

export const PLAN_NOT_INCLUDED = "plan_not_included";

export type PremiumServicesOwnerTool = (typeof PREMIUM_SERVICES_OWNER_TOOLS)[number];
export type VisitorBookingTool = (typeof VISITOR_BOOKING_TOOLS)[number];

export function isPremiumServicesOwnerTool(name: string): name is PremiumServicesOwnerTool {
  return (PREMIUM_SERVICES_OWNER_TOOLS as readonly string[]).includes(name);
}

export function isVisitorBookingTool(name: string): name is VisitorBookingTool {
  return (VISITOR_BOOKING_TOOLS as readonly string[]).includes(name);
}

/** Business Store (and legacy Start) may use services, marketing and agent tools, but not booking/CRM tools. */
export function planAllowsOwnerTool(plan: string, name: string): boolean {
  return hasPremiumPlan(plan) || !isPremiumServicesOwnerTool(name);
}

/** Booking, slot listing and lead capture never run on Business Store, on any channel. */
export function planAllowsVisitorBookingTool(plan: string, name: string): boolean {
  return hasPremiumPlan(plan) || !isVisitorBookingTool(name);
}

/** The public website widget is a Premium Services channel. */
export function planAllowsPublicWidget(plan: string): boolean {
  return hasPremiumPlan(plan);
}

/** JSON body + status for a widget request on a plan that does not include the public chat. */
export function publicWidgetPlanError(plan: string): { error: typeof PLAN_NOT_INCLUDED; status: 403 } | null {
  if (planAllowsPublicWidget(plan)) return null;
  return { error: PLAN_NOT_INCLUDED, status: 403 };
}

/**
 * Monthly recurring revenue from active paying subscriptions only.
 * Trial and suspended businesses are excluded.
 * Amounts follow the plan catalog: Business Store £99, Premium Services £199 (legacy Start counts as Business Store).
 */
export function monthlyRecurringRevenuePence(
  businesses: readonly { status: string; plan: string }[],
): number {
  let total = 0;
  for (const business of businesses) {
    if (business.status !== "active") continue;
    total += priceForPlan(business.plan);
  }
  return total;
}

export function countByStatus(businesses: readonly { status: string }[]): StatusCounts {
  const counts: StatusCounts = { total: businesses.length, active: 0, trial: 0, suspended: 0 };
  for (const business of businesses) {
    if (business.status === "active") counts.active += 1;
    else if (business.status === "trial") counts.trial += 1;
    else if (business.status === "suspended") counts.suspended += 1;
  }
  return counts;
}

export function parseBusinessFilter(input: {
  status?: string | null;
  query?: string | null;
}): BusinessFilter {
  const status =
    input.status === "active" || input.status === "trial" || input.status === "suspended"
      ? input.status
      : "all";
  return { status, query: (input.query ?? "").trim() };
}

export function filterBusinesses<T extends { status: string; name: string; ownerEmail: string }>(
  businesses: readonly T[],
  filter: { status?: string | null; query?: string | null },
): T[] {
  const parsed = parseBusinessFilter(filter);
  const query = parsed.query.toLowerCase();
  return businesses.filter((business) => {
    if (parsed.status !== "all" && business.status !== parsed.status) return false;
    if (!query) return true;
    return (
      business.name.toLowerCase().includes(query) || business.ownerEmail.toLowerCase().includes(query)
    );
  });
}

export function parsePaymentFilter(input: {
  status?: string | null;
  tenantId?: string | null;
}): PaymentFilter {
  const status =
    input.status === "succeeded" || input.status === "due" || input.status === "failed"
      ? input.status
      : "all";
  const tenantId = (input.tenantId ?? "").trim();
  return { status, tenantId: tenantId === "all" ? "" : tenantId };
}

export function filterPayments<T extends { status: string; tenantId: string }>(
  payments: readonly T[],
  filter: { status?: string | null; tenantId?: string | null },
): T[] {
  const parsed = parsePaymentFilter(filter);
  return payments.filter((payment) => {
    if (parsed.status !== "all" && payment.status !== parsed.status) return false;
    if (parsed.tenantId && payment.tenantId !== parsed.tenantId) return false;
    return true;
  });
}

/** Collected total is the sum of succeeded charges. Due and failed are counts. */
export function summarizePayments(
  payments: readonly { status: string; amountPence: number }[],
): PaymentSummary {
  const summary: PaymentSummary = { collectedPence: 0, dueCount: 0, failedCount: 0 };
  for (const payment of payments) {
    if (payment.status === "succeeded") summary.collectedPence += payment.amountPence;
    else if (payment.status === "due") summary.dueCount += 1;
    else if (payment.status === "failed") summary.failedCount += 1;
  }
  return summary;
}

export function formatGbp(pence: number): string {
  const negative = pence < 0;
  const absolute = Math.abs(Math.trunc(pence));
  const pounds = Math.floor(absolute / 100);
  const minor = absolute % 100;
  const body = minor === 0 ? String(pounds) : `${pounds}.${String(minor).padStart(2, "0")}`;
  return `${negative ? "-" : ""}£${body}`;
}
