'use client'

import { BillingApi, type CancelSubscriptionDto } from '@workspace/services'
import { useCallback, useState } from 'react'

interface UseCancelSubscriptionReturn {
  isLoading: boolean
  error: string | null
  cancel: () => Promise<CancelSubscriptionDto | null>
  resume: () => Promise<CancelSubscriptionDto | null>
}

/**
 * Cancel / resume the current subscription. A Stripe subscription ends at the
 * period close; a plan assigned without Stripe ends now and the org moves to
 * Free (`canceled_now`). The caller reloads subscription state afterwards.
 */
export function useCancelSubscription(): UseCancelSubscriptionReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cancel = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      return await BillingApi.cancelSubscription()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel subscription.')
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  const resume = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      return await BillingApi.resumeSubscription()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resume subscription.')
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  return { isLoading, error, cancel, resume }
}
