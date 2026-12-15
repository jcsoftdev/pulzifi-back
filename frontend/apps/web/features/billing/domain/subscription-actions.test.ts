import { describe, expect, test } from 'bun:test'
import { cancelOptionFor, canManageBilling } from './subscription-actions'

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

  test('a paid plan without a Stripe subscription goes to support', () => {
    expect(
      cancelOptionFor({
        plan_code: 'starter',
        stripe_subscription_id: '',
      })
    ).toBe('contact-support')
    expect(
      cancelOptionFor({
        plan_code: 'starter',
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
