import "server-only";
import { isPlatformAdmin } from "@/lib/admin-access";
import { basePrisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

export const ACCOUNT_DELETE_CONFIRM = true;

export type AccountDeletionActor = {
  id: string;
  email: string;
  role: string;
  tenantId: string;
};

export type AccountDeletionErrorCode =
  | "unauthorized"
  | "forbidden"
  | "invalid"
  | "invalid_password"
  | "billing_cancel_failed"
  | "delete_failed";

export type SubscriptionCancellationInput = {
  tenantId: string;
  ownerEmail: string;
};

export type SubscriptionCancellationResult =
  | { ok: true; provider: "internal" | "stripe"; cancelledSubscriptionIds: string[] }
  | { ok: false; code: "billing_cancel_failed"; provider: "internal" | "stripe" };

/**
 * Cancels whatever currently bills this tenant.
 * Today Stripe is not connected, so the default provider stops internal billing.
 * When STRIPE_SECRET_KEY is set, the Stripe-ready provider cancels live subscriptions first.
 */
export interface SubscriptionCancellationProvider {
  cancelTenantBilling(input: SubscriptionCancellationInput): Promise<SubscriptionCancellationResult>;
}

export type DeleteOwnerAccountInput = {
  userId: string;
  tenantId: string;
  password: string;
  confirm: unknown;
  cancellationProvider?: SubscriptionCancellationProvider;
};

export type DeleteOwnerAccountResult =
  | { ok: true }
  | { ok: false; code: AccountDeletionErrorCode };

const STRIPE_API = "https://api.stripe.com/v1";
const BILLABLE_STRIPE_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "paused",
  "incomplete",
]);

type StripeList<T> = { data?: T[]; has_more?: boolean };
type StripeCustomer = { id?: string; email?: string | null; metadata?: Record<string, string> };
type StripeSubscription = {
  id?: string;
  status?: string;
  customer?: string | { id?: string };
  metadata?: Record<string, string>;
};

export function canSelfDeleteAccount(user: AccountDeletionActor | null): user is AccountDeletionActor {
  if (!user) return false;
  if (!user.tenantId.trim()) return false;
  if (user.role !== "owner") return false;
  if (isPlatformAdmin(user)) return false;
  return true;
}

/** Default: internal stop. Stripe hook activates only when a secret key is configured. */
export function createDefaultCancellationProvider(
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): SubscriptionCancellationProvider {
  const secret = env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (secret) return createStripeCancellationProvider({ secretKey: secret, fetchImpl });
  return internalBillingCancellationProvider;
}

/**
 * Stops internal billing. The tenant row is suspended and priced at 0 in the
 * deletion transaction; this provider records that no external processor is live.
 */
export const internalBillingCancellationProvider: SubscriptionCancellationProvider = {
  async cancelTenantBilling() {
    return { ok: true, provider: "internal", cancelledSubscriptionIds: [] };
  },
};

export function createStripeCancellationProvider(options: {
  secretKey: string;
  fetchImpl?: typeof fetch;
}): SubscriptionCancellationProvider {
  const secretKey = options.secretKey.trim();
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    async cancelTenantBilling(input) {
      if (!secretKey) {
        return { ok: false, code: "billing_cancel_failed", provider: "stripe" };
      }
      try {
        const cancelledSubscriptionIds = await cancelStripeSubscriptionsForTenant({
          secretKey,
          fetchImpl,
          tenantId: input.tenantId,
          ownerEmail: input.ownerEmail,
        });
        return { ok: true, provider: "stripe", cancelledSubscriptionIds };
      } catch {
        return { ok: false, code: "billing_cancel_failed", provider: "stripe" };
      }
    },
  };
}

/**
 * Critical safety invariant: if external billing cancellation fails, deletion aborts.
 * A customer must never be deleted locally while still billed externally.
 */
export async function cancelTenantBillingBeforeDelete(
  input: SubscriptionCancellationInput,
  provider: SubscriptionCancellationProvider = createDefaultCancellationProvider(),
): Promise<SubscriptionCancellationResult> {
  if (!input.tenantId.trim()) {
    return { ok: false, code: "billing_cancel_failed", provider: "internal" };
  }
  try {
    return await provider.cancelTenantBilling({
      tenantId: input.tenantId.trim(),
      ownerEmail: input.ownerEmail.trim().toLowerCase(),
    });
  } catch {
    return { ok: false, code: "billing_cancel_failed", provider: "internal" };
  }
}

export async function deleteOwnerAccount(input: DeleteOwnerAccountInput): Promise<DeleteOwnerAccountResult> {
  const tenantId = input.tenantId.trim();
  const password = input.password;
  if (!input.userId.trim() || !tenantId) return { ok: false, code: "forbidden" };
  if (input.confirm !== ACCOUNT_DELETE_CONFIRM) return { ok: false, code: "invalid" };
  if (typeof password !== "string" || password.length === 0) return { ok: false, code: "invalid" };

  const preview = await loadOwnerForDeletion(input.userId, tenantId, password);
  if (!preview.ok) return preview;

  const billing = await cancelTenantBillingBeforeDelete(
    { tenantId, ownerEmail: preview.email },
    input.cancellationProvider ?? createDefaultCancellationProvider(),
  );
  if (!billing.ok) return { ok: false, code: "billing_cancel_failed" };

  try {
    await basePrisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: input.userId },
        select: {
          id: true,
          email: true,
          role: true,
          tenantId: true,
          passwordHash: true,
        },
      });
      if (!user || user.tenantId !== tenantId) {
        throw new AccountDeletionAbort("forbidden");
      }
      if (!canSelfDeleteAccount({ id: user.id, email: user.email, role: user.role, tenantId: user.tenantId ?? "" })) {
        throw new AccountDeletionAbort("forbidden");
      }
      const matches = await verifyPassword(password, user.passwordHash);
      if (!matches) throw new AccountDeletionAbort("invalid_password");

      await tx.tenant.update({
        where: { id: tenantId },
        data: { subscriptionStatus: "suspended", monthlyPricePence: 0 },
      });
      await tx.tenant.delete({ where: { id: tenantId } });
    });
  } catch (error) {
    if (error instanceof AccountDeletionAbort) return { ok: false, code: error.code };
    return { ok: false, code: "delete_failed" };
  }

  return { ok: true };
}

class AccountDeletionAbort extends Error {
  constructor(readonly code: AccountDeletionErrorCode) {
    super(code);
    this.name = "AccountDeletionAbort";
  }
}

async function loadOwnerForDeletion(
  userId: string,
  tenantId: string,
  password: string,
): Promise<{ ok: true; email: string } | { ok: false; code: AccountDeletionErrorCode }> {
  const user = await basePrisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, tenantId: true, passwordHash: true },
  });
  if (!user) return { ok: false, code: "forbidden" };
  if (user.tenantId !== tenantId) return { ok: false, code: "forbidden" };
  if (!canSelfDeleteAccount({ id: user.id, email: user.email, role: user.role, tenantId: user.tenantId ?? "" })) {
    return { ok: false, code: "forbidden" };
  }
  const matches = await verifyPassword(password, user.passwordHash);
  if (!matches) return { ok: false, code: "invalid_password" };
  return { ok: true, email: user.email };
}

async function cancelStripeSubscriptionsForTenant(input: {
  secretKey: string;
  fetchImpl: typeof fetch;
  tenantId: string;
  ownerEmail: string;
}): Promise<string[]> {
  const customers = await findStripeCustomers(input);
  const subscriptionIds = new Set<string>();

  for (const customer of customers) {
    const listed = await listStripeSubscriptionsForCustomer(input, customer.id);
    for (const subscription of listed) {
      if (subscription.id && isBillableStripeStatus(subscription.status)) {
        subscriptionIds.add(subscription.id);
      }
    }
  }

  const searched = await searchStripeSubscriptionsByTenant(input);
  for (const subscription of searched) {
    if (subscription.id && isBillableStripeStatus(subscription.status)) {
      subscriptionIds.add(subscription.id);
    }
  }

  const cancelled: string[] = [];
  for (const subscriptionId of subscriptionIds) {
    await cancelStripeSubscription(input, subscriptionId);
    cancelled.push(subscriptionId);
  }
  return cancelled;
}

async function findStripeCustomers(input: {
  secretKey: string;
  fetchImpl: typeof fetch;
  tenantId: string;
  ownerEmail: string;
}): Promise<Array<{ id: string }>> {
  const found = new Map<string, { id: string }>();
  const email = input.ownerEmail.trim().toLowerCase();
  if (email) {
    const listed = await stripeList<StripeCustomer>(input, `/customers?email=${encodeURIComponent(email)}&limit=100`);
    for (const customer of listed) {
      if (customer.id) found.set(customer.id, { id: customer.id });
    }
  }

  const tenantQuery = `metadata['tenantId']:'${escapeStripeSearch(input.tenantId)}'`;
  try {
    const searched = await stripeSearch<StripeCustomer>(input, "customers", tenantQuery);
    for (const customer of searched) {
      if (customer.id) found.set(customer.id, { id: customer.id });
    }
  } catch (error) {
    // Search is optional when the account has no Search API; email listing still ran.
    if (!(error instanceof StripeSearchUnavailable)) throw error;
  }

  return [...found.values()];
}

async function listStripeSubscriptionsForCustomer(
  input: { secretKey: string; fetchImpl: typeof fetch },
  customerId: string,
): Promise<StripeSubscription[]> {
  return stripeList<StripeSubscription>(
    input,
    `/subscriptions?customer=${encodeURIComponent(customerId)}&status=all&limit=100`,
  );
}

async function searchStripeSubscriptionsByTenant(input: {
  secretKey: string;
  fetchImpl: typeof fetch;
  tenantId: string;
}): Promise<StripeSubscription[]> {
  const query = `metadata['tenantId']:'${escapeStripeSearch(input.tenantId)}'`;
  try {
    return await stripeSearch<StripeSubscription>(input, "subscriptions", query);
  } catch (error) {
    if (error instanceof StripeSearchUnavailable) return [];
    throw error;
  }
}

async function cancelStripeSubscription(
  input: { secretKey: string; fetchImpl: typeof fetch },
  subscriptionId: string,
): Promise<void> {
  const response = await stripeRequest(input, "DELETE", `/subscriptions/${encodeURIComponent(subscriptionId)}`);
  if (response.status === 404) return;
  if (!response.ok) {
    throw new Error("stripe_cancel_failed");
  }
  const body = (await response.json().catch(() => null)) as { status?: string } | null;
  if (body?.status && isBillableStripeStatus(body.status)) {
    throw new Error("stripe_cancel_incomplete");
  }
}

async function stripeList<T>(
  input: { secretKey: string; fetchImpl: typeof fetch },
  path: string,
): Promise<T[]> {
  const rows: T[] = [];
  let startingAfter = "";
  for (let page = 0; page < 20; page += 1) {
    const suffix = startingAfter ? `&starting_after=${encodeURIComponent(startingAfter)}` : "";
    const response = await stripeRequest(input, "GET", `${path}${suffix}`);
    if (!response.ok) throw new Error("stripe_list_failed");
    const body = (await response.json()) as StripeList<T & { id?: string }>;
    const data = Array.isArray(body.data) ? body.data : [];
    rows.push(...data);
    if (!body.has_more || data.length === 0) break;
    const lastId = data[data.length - 1]?.id;
    if (!lastId) break;
    startingAfter = lastId;
  }
  return rows;
}

async function stripeSearch<T>(
  input: { secretKey: string; fetchImpl: typeof fetch },
  resource: "customers" | "subscriptions",
  query: string,
): Promise<T[]> {
  const response = await stripeRequest(
    input,
    "GET",
    `/${resource}/search?query=${encodeURIComponent(query)}&limit=100`,
  );
  if (response.status === 400 || response.status === 404) {
    throw new StripeSearchUnavailable();
  }
  if (!response.ok) throw new Error("stripe_search_failed");
  const body = (await response.json()) as StripeList<T>;
  return Array.isArray(body.data) ? body.data : [];
}

async function stripeRequest(
  input: { secretKey: string; fetchImpl: typeof fetch },
  method: "GET" | "DELETE",
  path: string,
): Promise<Response> {
  return input.fetchImpl(`${STRIPE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${input.secretKey}`,
    },
  });
}

function isBillableStripeStatus(status: string | undefined): boolean {
  return Boolean(status && BILLABLE_STRIPE_STATUSES.has(status));
}

function escapeStripeSearch(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("'", "\\'");
}

class StripeSearchUnavailable extends Error {
  constructor() {
    super("stripe_search_unavailable");
    this.name = "StripeSearchUnavailable";
  }
}
