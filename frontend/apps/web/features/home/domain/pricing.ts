/**
 * Pricing plans for the home page. Plan content (name, features, CTA) comes
 * from the CMS `plans` collection; prices come from public.plans, which caches
 * the Stripe amounts. Nothing here hardcodes a price.
 */

export type BillingCycle = 'monthly' | 'annual'

export type HomePlan = {
  /** Unique per plan (the CMS doc id); planCode is not unique in the CMS. */
  id: string
  name: string
  code: string | null
  /** Monthly price as formatted by the CMS, e.g. "$29" or "Custom". */
  price: string
  /** Yearly total, e.g. "$290"; null when the plan has no annual price. */
  priceAnnual: string | null
  period: string
  tagline: string
  features: {
    text: string
    included: boolean
  }[]
  ctaLabel: string
  ctaHref: string
  highlighted: boolean
  badge: string | null
}

/** Shape of a CMS `plans` doc, as returned by Payload with its price hook. */
export type CmsPlanDoc = {
  id?: string | number
  name: string
  planCode?: string | null
  resolvedPrice?: string | null
  resolvedPriceAnnual?: string | null
  period?: string | null
  tagline?: string | null
  features?:
    | {
        text?: string | null
        included?: boolean | null
      }[]
    | null
  ctaLabel?: string | null
  ctaHref?: string | null
  highlighted?: boolean | null
  popularBadge?: string | null
  createdAt?: string
}

export function planFromCmsDoc(doc: CmsPlanDoc): HomePlan {
  return {
    id: String(doc.id ?? doc.planCode ?? doc.name),
    name: doc.name,
    code: doc.planCode ?? null,
    price: doc.resolvedPrice ?? 'Custom',
    priceAnnual: doc.resolvedPriceAnnual ?? null,
    period: doc.period ?? '',
    tagline: doc.tagline ?? '',
    features: (doc.features ?? [])
      .filter((f) => Boolean(f.text))
      .map((f) => ({
        text: f.text ?? '',
        included: f.included ?? true,
      })),
    ctaLabel: doc.ctaLabel ?? 'Get started',
    ctaHref: doc.ctaHref ?? '/register',
    highlighted: doc.highlighted ?? false,
    badge: doc.popularBadge ?? null,
  }
}

const PLAN_ORDER = [
  'free',
  'starter',
  'pro',
  'enterprise',
]

/** Cheapest to most complete; unknown plan codes go last, keeping their order. */
export function sortPlans(plans: HomePlan[]): HomePlan[] {
  const rank = (plan: HomePlan) => {
    const index = plan.code ? PLAN_ORDER.indexOf(plan.code) : -1
    return index === -1 ? PLAN_ORDER.length : index
  }
  return plans
    .map((plan, index) => ({
      plan,
      index,
    }))
    .sort((a, b) => rank(a.plan) - rank(b.plan) || a.index - b.index)
    .map(({ plan }) => plan)
}

/** Numeric amount of a formatted price ("$1,290.50" → 1290.5); null for "Custom". */
export function parseAmount(price: string | null | undefined): number | null {
  if (!price) return null
  const match = price.replace(/,/g, '').match(/\d+(\.\d+)?/)
  return match ? Number(match[0]) : null
}

/** "$" for "$29", "EUR " for "EUR 29". */
function currencyPrefix(price: string): string {
  return price.replace(/[\d,.]+.*$/, '')
}

export function hasAnnualOffer(plan: HomePlan): boolean {
  const yearly = parseAmount(plan.priceAnnual)
  return yearly !== null && yearly > 0
}

export type DisplayPrice = {
  amount: string
  period: string
  /** Small print under the price, e.g. the yearly total. */
  note: string | null
}

export function displayPrice(plan: HomePlan, cycle: BillingCycle): DisplayPrice {
  const monthly = parseAmount(plan.price)
  const period = monthly && monthly > 0 ? plan.period || '/month' : ''

  if (cycle === 'annual' && hasAnnualOffer(plan) && plan.priceAnnual) {
    const perMonth = Math.round((parseAmount(plan.priceAnnual) ?? 0) / 12)
    return {
      amount: `${currencyPrefix(plan.priceAnnual)}${perMonth}`,
      period: '/month',
      note: `Billed annually (${plan.priceAnnual}/yr)`,
    }
  }

  return {
    amount: plan.price,
    period,
    note: null,
  }
}

/**
 * Largest annual discount across plans, as a whole percent (0 when no plan has
 * a cheaper yearly price). Computed from real prices so the badge never lies.
 */
export function annualSavingsPercent(plans: HomePlan[]): number {
  let best = 0
  for (const plan of plans) {
    const monthly = parseAmount(plan.price)
    const yearly = parseAmount(plan.priceAnnual)
    if (!monthly || !yearly) continue
    const saving = Math.floor((1 - yearly / (monthly * 12)) * 100)
    if (saving > best) best = saving
  }
  return best
}

/** Register links carry the chosen plan and cycle so signup can preselect them. */
export function planCtaHref(plan: HomePlan, cycle: BillingCycle): string {
  if (!plan.code || !plan.ctaHref.includes('/register')) return plan.ctaHref
  const separator = plan.ctaHref.includes('?') ? '&' : '?'
  const billing = cycle === 'annual' ? 'yearly' : 'monthly'
  return `${plan.ctaHref}${separator}plan=${encodeURIComponent(plan.code)}&cycle=${billing}`
}

/** schema.org Offers for plans with a known price; custom-priced plans are left out. */
export function schemaOffers(plans: HomePlan[]) {
  return plans.flatMap((plan) => {
    const amount = parseAmount(plan.price)
    if (amount === null) return []
    return [
      {
        '@type': 'Offer' as const,
        name: plan.name,
        price: String(amount),
        priceCurrency: plan.price.trim().startsWith('$') ? 'USD' : plan.price.trim().slice(0, 3),
      },
    ]
  })
}
