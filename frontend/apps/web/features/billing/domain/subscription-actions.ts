/**
 * Billing Feature — what the current user can do with the org's subscription.
 * Pure functions so the server page and client card share one rule.
 */

/**
 * Roles the backend accepts for billing writes (checkout, portal, plan change,
 * cancel/resume). Mirrors requireAdminOrSuperAdmin in
 * modules/billing/infrastructure/http/module.go; `role` is the highest JWT role
 * returned by GET /auth/me.
 */
const BILLING_MANAGER_ROLES = new Set([
  'ADMIN',
  'SUPER_ADMIN',
])

export function canManageBilling(role: string | null | undefined): boolean {
  return role ? BILLING_MANAGER_ROLES.has(role) : false
}

/**
 * How the subscription card should offer cancellation:
 * - `cancel`: backed by a live Stripe subscription, so Cancel / Resume works.
 * - `trial`: free trial with nothing billed; it simply ends if no plan is chosen.
 * - `free`: the Free plan (where expired trials land), never billed.
 * - `none`: no plan code at all, so there is nothing to say about canceling.
 * - `contact-support`: paid plan assigned without a Stripe subscription (e.g.
 *   set up by our team), so it can't be canceled self-serve.
 */
export type CancelOption = 'cancel' | 'trial' | 'free' | 'none' | 'contact-support'

export function cancelOptionFor(subscription: {
  plan_code?: string | null
  stripe_subscription_id?: string | null
}): CancelOption {
  if (subscription.stripe_subscription_id) return 'cancel'
  const planCode = subscription.plan_code?.trim()
  if (!planCode) return 'none'
  if (planCode === 'trial') return 'trial'
  if (planCode === 'free') return 'free'
  return 'contact-support'
}
