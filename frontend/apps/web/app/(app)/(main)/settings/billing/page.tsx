import { AuthApi } from '@workspace/services'
import { Suspense } from 'react'
import { BillingTab, canManageBilling } from '@/features/billing'

export const metadata = {
  title: 'Billing',
}

/**
 * /settings/billing — Stripe subscription management.
 * Auth is guaranteed by the (main) layout's AuthGuard.
 * BillingTab is a client component (hooks for subscription + checkout).
 * Wrapped in Suspense because BillingTab calls useSearchParams() (reads the
 * ?promo= apply-link param) — Next.js requires a boundary for that hook.
 */
export default async function BillingPage() {
  // Billing writes are ADMIN / SUPER_ADMIN only on the backend, so other members
  // get a read-only page instead of buttons that fail. If the role can't be
  // read, keep the actions: the backend still enforces the rule.
  let canManage = true
  try {
    const user = await AuthApi.getCurrentUser()
    canManage = canManageBilling(user.role)
  } catch {
    // Not critical — fall back to the backend's own role check
  }

  return (
    <Suspense>
      <BillingTab canManageBilling={canManage} />
    </Suspense>
  )
}
