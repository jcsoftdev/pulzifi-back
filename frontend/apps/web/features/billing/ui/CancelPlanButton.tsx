'use client'

import { Button } from '@workspace/ui/components/atoms/button'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { notification } from '@/lib/notification'
import { useCancelSubscription } from '../application/useCancelSubscription'
import {
  CANCEL_CONFIRM_COPY,
  type CancelTiming,
  cancelSuccessCopy,
} from '../domain/subscription-actions'

interface CancelPlanButtonProps {
  /** True when a period-end cancellation is already scheduled. */
  cancelScheduled: boolean
  /**
   * Reloads the subscription after a cancel/resume succeeds. The billing page
   * holds the subscription in client state, which router.refresh() does not
   * re-fetch — without this the card keeps showing "Cancel plan".
   */
  onChanged?: () => void | Promise<void>
  timing?: CancelTiming
}

/**
 * Always-visible cancel / resume control. When no cancellation is scheduled it
 * offers "Cancel plan" (with confirm). When one is pending it offers "Resume
 * plan" to revert it. `timing` says whether the plan ends at the period close
 * or right away (plans assigned without Stripe).
 */
export function CancelPlanButton({
  cancelScheduled,
  onChanged,
  timing = 'period-end',
}: CancelPlanButtonProps) {
  const router = useRouter()
  const { isLoading, error, cancel, resume } = useCancelSubscription()
  const [confirming, setConfirming] = useState(false)

  const handleCancel = async () => {
    const res = await cancel()
    if (res) {
      notification.success(cancelSuccessCopy(res))
      setConfirming(false)
      await onChanged?.()
      router.refresh()
    }
  }

  const handleResume = async () => {
    const res = await resume()
    if (res) {
      notification.success({
        title: 'Cancellation reverted',
        description: 'Your subscription will renew normally.',
      })
      await onChanged?.()
      router.refresh()
    }
  }

  if (cancelScheduled) {
    return (
      <div className="flex flex-col items-start gap-1">
        <Button type="button" variant="outline" size="sm" disabled={isLoading} onClick={handleResume}>
          {isLoading ? 'Resuming...' : 'Resume plan'}
        </Button>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    )
  }

  if (confirming) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-xs text-muted-foreground">{CANCEL_CONFIRM_COPY[timing]}</p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isLoading}
            onClick={handleCancel}
          >
            {isLoading ? 'Canceling...' : 'Confirm cancellation'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isLoading}
            onClick={() => setConfirming(false)}
          >
            Keep plan
          </Button>
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    )
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        disabled={isLoading}
        onClick={() => setConfirming(true)}
      >
        Cancel plan
      </Button>
    </div>
  )
}
