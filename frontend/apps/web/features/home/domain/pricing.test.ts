import { describe, expect, it } from 'bun:test'
import {
  annualSavingsPercent,
  displayPrice,
  type HomePlan,
  parseAmount,
  planCtaHref,
  planFromCmsDoc,
  schemaOffers,
  sortPlans,
} from './pricing'

function plan(overrides: Partial<HomePlan> = {}): HomePlan {
  return {
    id: 'starter',
    name: 'Starter',
    code: 'starter',
    price: '$29',
    priceAnnual: '$290',
    period: '/month',
    tagline: '',
    features: [],
    ctaLabel: 'Try it now',
    ctaHref: '/register',
    highlighted: false,
    badge: null,
    ...overrides,
  }
}

describe('parseAmount', () => {
  it('reads formatted prices', () => {
    expect(parseAmount('$29')).toBe(29)
    expect(parseAmount('$1,290.50')).toBe(1290.5)
    expect(parseAmount('EUR 19')).toBe(19)
  })

  it('returns null for prices without a number', () => {
    expect(parseAmount('Custom')).toBeNull()
    expect(parseAmount(null)).toBeNull()
  })
})

describe('displayPrice', () => {
  it('shows the monthly price with its period', () => {
    expect(displayPrice(plan(), 'monthly')).toEqual({
      amount: '$29',
      period: '/month',
      note: null,
    })
  })

  it('shows the per-month equivalent and yearly total when annual', () => {
    expect(displayPrice(plan(), 'annual')).toEqual({
      amount: '$24',
      period: '/month',
      note: 'Billed annually ($290/yr)',
    })
  })

  it('keeps free and custom plans unchanged on annual', () => {
    const free = plan({
      code: 'free',
      price: '$0',
      priceAnnual: '$0',
      period: '',
    })
    expect(displayPrice(free, 'annual')).toEqual({
      amount: '$0',
      period: '',
      note: null,
    })

    const custom = plan({
      code: 'enterprise',
      price: 'Custom',
      priceAnnual: null,
      period: '',
    })
    expect(displayPrice(custom, 'annual')).toEqual({
      amount: 'Custom',
      period: '',
      note: null,
    })
  })
})

describe('annualSavingsPercent', () => {
  it('returns the best real discount', () => {
    expect(
      annualSavingsPercent([
        plan({
          price: '$29',
          priceAnnual: '$290',
        }),
        plan({
          price: '$89',
          priceAnnual: '$712',
        }),
      ])
    ).toBe(33)
  })

  it('is 0 when no plan is cheaper yearly', () => {
    expect(
      annualSavingsPercent([
        plan({
          price: '$10',
          priceAnnual: '$120',
        }),
      ])
    ).toBe(0)
    expect(
      annualSavingsPercent([
        plan({
          price: 'Custom',
          priceAnnual: null,
        }),
      ])
    ).toBe(0)
  })
})

describe('planCtaHref', () => {
  it('adds plan and cycle to register links', () => {
    expect(planCtaHref(plan(), 'monthly')).toBe('/register?plan=starter&cycle=monthly')
    expect(planCtaHref(plan(), 'annual')).toBe('/register?plan=starter&cycle=yearly')
  })

  it('leaves other links alone', () => {
    expect(
      planCtaHref(
        plan({
          code: 'enterprise',
          ctaHref: '/contact',
        }),
        'monthly'
      )
    ).toBe('/contact')
  })
})

describe('sortPlans', () => {
  it('orders by plan tier and keeps unknown plans last', () => {
    const sorted = sortPlans([
      plan({
        code: 'enterprise',
      }),
      plan({
        code: 'custom-x',
      }),
      plan({
        code: 'free',
      }),
      plan({
        code: 'pro',
      }),
      plan({
        code: 'starter',
      }),
    ])
    expect(sorted.map((p) => p.code)).toEqual([
      'free',
      'starter',
      'pro',
      'enterprise',
      'custom-x',
    ])
  })
})

describe('planFromCmsDoc', () => {
  it('falls back to safe defaults', () => {
    const result = planFromCmsDoc({
      name: 'Enterprise',
      planCode: 'enterprise',
      features: [
        {
          text: 'Unlimited pages',
        },
        {
          text: '',
        },
      ],
    })
    expect(result.price).toBe('Custom')
    expect(result.priceAnnual).toBeNull()
    expect(result.features).toEqual([
      {
        text: 'Unlimited pages',
        included: true,
      },
    ])
    expect(result.ctaHref).toBe('/register')
  })
})

describe('schemaOffers', () => {
  it('lists priced plans and skips custom ones', () => {
    expect(
      schemaOffers([
        plan({
          name: 'Free',
          price: '$0',
        }),
        plan({
          name: 'Starter',
          price: '$29',
        }),
        plan({
          name: 'Enterprise',
          price: 'Custom',
        }),
      ])
    ).toEqual([
      {
        '@type': 'Offer',
        name: 'Free',
        price: '0',
        priceCurrency: 'USD',
      },
      {
        '@type': 'Offer',
        name: 'Starter',
        price: '29',
        priceCurrency: 'USD',
      },
    ])
  })
})
