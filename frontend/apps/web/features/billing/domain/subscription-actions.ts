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
 * - `cancel-now`: paid plan assigned without Stripe; canceling moves the org to
 *   Free right away because there is no billed period.
 * - `contact-support`: Enterprise, or a Stripe customer without a local
 *   subscription (Stripe may still bill it), so it can't be canceled self-serve.
 */
export type CancelOption = 'cancel' | 'cancel-now' | 'trial' | 'free' | 'none' | 'contact-support'

export function cancelOptionFor(subscription: {
  plan_code?: string | null
  stripe_subscription_id?: string | null
  stripe_customer_id?: string | null
}): CancelOption {
  if (subscription.stripe_subscription_id) return 'cancel'
  const planCode = subscription.plan_code?.trim()
  if (!planCode) return 'none'
  if (planCode === 'trial') return 'trial'
  if (planCode === 'free') return 'free'
  if (planCode === 'enterprise' || subscription.stripe_customer_id) return 'contact-support'
  return 'cancel-now'
}

export type CancelTiming = 'period-end' | 'immediate'

const CANCEL_TIMING_BY_OPTION: Record<CancelOption, CancelTiming | null> = {
  cancel: 'period-end',
  'cancel-now': 'immediate',
  trial: null,
  free: null,
  none: null,
  'contact-support': null,
}

export function cancelTimingFor(option: CancelOption): CancelTiming | null {
  return CANCEL_TIMING_BY_OPTION[option]
}

export const CANCEL_CONFIRM_COPY: Record<CancelTiming, string> = {
  'period-end':
    "You'll keep access until the end of the current billing period, then your plan ends.",
  immediate:
    "Your plan ends now and the organization moves to the Free plan. You won't be charged.",
}

export interface CancelResult {
  canceled_now?: boolean
  cancel_at: string | null
}

export function cancelSuccessCopy(result: CancelResult): {
  title: string
  description: string
} {
  if (result.canceled_now) {
    return {
      title: 'Plan canceled',
      description: 'Your organization is now on the Free plan.',
    }
  }
  if (!result.cancel_at) {
    return {
      title: 'Plan cancellation scheduled',
      description: 'Your plan will be canceled at the end of the current period.',
    }
  }
  const endsOn = new Date(result.cancel_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  return {
    title: 'Plan cancellation scheduled',
    description: `Your plan stays active until ${endsOn}.`,
  }
}
