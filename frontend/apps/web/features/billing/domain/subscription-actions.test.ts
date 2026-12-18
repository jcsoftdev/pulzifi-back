import { describe, expect, test } from 'bun:test'
import {
  CANCEL_CONFIRM_COPY,
  cancelOptionFor,
  cancelSuccessCopy,
  cancelTimingFor,
  canManageBilling,
} from './subscription-actions'

describe('canManageBilling', () => {
  test('allows the roles the backend billing guard accepts', () => {
    expect(canManageBilling('ADMIN')).toBe(true)
    expect(canManageBilling('SUPER_ADMIN')).toBe(true)
  })

  test('denies other roles and a missing role', () => {
    expect(canManageBilling('USER')).toBe(false)
    expect(canManageBilling('VIEWER')).toBe(false)
    expect(canManageBilling('')).toBe(false)
    expect(canManageBilling(undefined)).toBe(false)
    expect(canManageBilling(null)).toBe(false)
  })
})

describe('cancelOptionFor', () => {
  test('a live Stripe subscription can be canceled', () => {
    expect(
      cancelOptionFor({
        plan_code: 'pro',
        stripe_subscription_id: 'sub_123',
      })
    ).toBe('cancel')
  })

  test('a trial without a Stripe subscription has nothing to cancel', () => {
    expect(
      cancelOptionFor({
        plan_code: 'trial',
        stripe_subscription_id: '',
      })
    ).toBe('trial')
  })

  test('a paid plan assigned without Stripe can be canceled right away', () => {
    expect(
      cancelOptionFor({
        plan_code: 'starter',
        stripe_subscription_id: '',
      })
    ).toBe('cancel-now')
    expect(
      cancelOptionFor({
        plan_code: 'pro',
        stripe_subscription_id: null,
      })
    ).toBe('cancel-now')
  })

  test('a paid plan whose org has a Stripe customer goes to support', () => {
    expect(
      cancelOptionFor({
        plan_code: 'pro',
        stripe_subscription_id: null,
        stripe_customer_id: 'cus_123',
      })
    ).toBe('contact-support')
  })

  test('an Enterprise plan without Stripe goes to support', () => {
    expect(
      cancelOptionFor({
        plan_code: 'enterprise',
        stripe_subscription_id: null,
      })
    ).toBe('contact-support')
  })

  test('the Free plan is never billed, so there is nothing to cancel', () => {
    expect(
      cancelOptionFor({
        plan_code: 'free',
        stripe_subscription_id: null,
      })
    ).toBe('free')
  })

  test('a missing plan code shows no cancel guidance', () => {
    expect(
      cancelOptionFor({
        plan_code: '',
        stripe_subscription_id: null,
      })
    ).toBe('none')
    expect(
      cancelOptionFor({
        plan_code: null,
        stripe_subscription_id: null,
      })
    ).toBe('none')
    expect(cancelOptionFor({})).toBe('none')
  })
})

describe('cancelTimingFor', () => {
  test('only cancelable options have a timing', () => {
    expect(cancelTimingFor('cancel')).toBe('period-end')
    expect(cancelTimingFor('cancel-now')).toBe('immediate')
    expect(cancelTimingFor('trial')).toBeNull()
    expect(cancelTimingFor('free')).toBeNull()
    expect(cancelTimingFor('none')).toBeNull()
    expect(cancelTimingFor('contact-support')).toBeNull()
  })

  test('the immediate confirmation says the org moves to Free', () => {
    expect(CANCEL_CONFIRM_COPY.immediate).toContain('Free plan')
  })
})

describe('cancelSuccessCopy', () => {
  test('an immediate cancel reports the move to Free', () => {
    expect(
      cancelSuccessCopy({
        canceled_now: true,
        cancel_at: null,
      })
    ).toEqual({
      title: 'Plan canceled',
      description: 'Your organization is now on the Free plan.',
    })
  })

  test('a scheduled cancel reports when access ends', () => {
    const copy = cancelSuccessCopy({
      canceled_now: false,
      cancel_at: '2027-01-11T12:00:00Z',
    })
    expect(copy.title).toBe('Plan cancellation scheduled')
    expect(copy.description).toMatch(/^Your plan stays active until Jan 1[012], 2027\.$/)
  })

  test('a scheduled cancel without a date falls back to the period end', () => {
    expect(
      cancelSuccessCopy({
        cancel_at: null,
      }).description
    ).toBe('Your plan will be canceled at the end of the current period.')
  })
})
