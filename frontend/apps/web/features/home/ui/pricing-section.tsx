'use client'

import { cn } from '@workspace/ui/lib/utils'
import { ArrowRight, Check, Minus, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { PRICING } from '../domain/content'
import {
  annualSavingsPercent,
  type BillingCycle,
  displayPrice,
  type HomePlan,
  hasAnnualOffer,
  planCtaHref,
} from '../domain/pricing'
import { ButtonLink, Container, Eyebrow, h2Class, IconChip } from './primitives'

const GRID_COLUMNS: Record<number, string> = {
  1: 'sm:mx-auto sm:max-w-[380px]',
  2: 'sm:grid-cols-2 lg:mx-auto lg:max-w-[800px]',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
}

type PricingCopy = {
  eyebrow: string
  headlineStart: string
  headlineHighlight: string
  subheadline: string
}

export function PricingSection({
  plans,
  copy = PRICING,
  heading: Heading = 'h2',
  showCompareLink = true,
  className,
}: {
  plans: HomePlan[]
  copy?: PricingCopy
  /** Use 'h1' when the section is the page's main content (the /pricing page). */
  heading?: 'h1' | 'h2'
  showCompareLink?: boolean
  className?: string
}) {
  const [cycle, setCycle] = useState<BillingCycle>('monthly')

  const hasPlans = plans.length > 0
  const showToggle = plans.some(hasAnnualOffer)
  const savings = annualSavingsPercent(plans)
  const columns = GRID_COLUMNS[plans.length] ?? 'sm:grid-cols-2 lg:grid-cols-4'

  return (
    // biome-ignore lint/correctness/useUniqueElementIds: static nav anchor ID
    <section id="pricing" className={cn('scroll-mt-20 bg-zinc-50 py-20 sm:py-28', className)}>
      <Container>
        <div className="mx-auto flex max-w-[680px] flex-col items-center text-center">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <Heading
            className={cn(h2Class, 'mt-3', Heading === 'h1' && 'sm:text-5xl lg:text-[56px]')}
          >
            {copy.headlineStart} <IconChip icon={ShieldCheck} />{' '}
            <span className="text-[var(--pz-accent)]">{copy.headlineHighlight}</span>
          </Heading>
          <p className="mt-4 text-base text-zinc-500 leading-relaxed sm:text-lg">
            {copy.subheadline}
          </p>

          {showToggle && (
            <fieldset className="mt-8 inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white p-1">
              <legend className="sr-only">Billing period</legend>
              <CycleButton active={cycle === 'monthly'} onClick={() => setCycle('monthly')}>
                {PRICING.monthlyLabel}
              </CycleButton>
              <CycleButton active={cycle === 'annual'} onClick={() => setCycle('annual')}>
                {PRICING.annualLabel}
                {savings > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 font-medium text-[11px]',
                      cycle === 'annual'
                        ? 'bg-white/15 text-white'
                        : 'bg-[var(--pz-accent-tint)] text-[var(--pz-accent)]'
                    )}
                  >
                    Save {savings}%
                  </span>
                )}
              </CycleButton>
            </fieldset>
          )}
        </div>

        {hasPlans ? (
          <ul className={cn('mt-12 grid gap-4', columns)}>
            {plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} cycle={cycle} />
            ))}
          </ul>
        ) : (
          // Plans come from the CMS; if it's unreachable, keep the section (and
          // the #pricing anchor other buttons point at) with a way forward.
          <p className="mx-auto mt-12 max-w-[520px] rounded-3xl border border-zinc-200 bg-white px-6 py-8 text-center text-zinc-500">
            We couldn’t load the plans right now. Please refresh, or{' '}
            <Link href="/contact" className="font-medium text-pz-ink underline underline-offset-4">
              contact us
            </Link>{' '}
            for pricing.
          </p>
        )}

        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <p className="inline-flex items-center gap-2 text-balance text-[14px] text-zinc-500">
            <ShieldCheck className="size-4 shrink-0 text-[var(--pz-accent)]" aria-hidden="true" />
            {PRICING.note}
          </p>
          {showCompareLink && (
            <Link
              href={PRICING.compareHref}
              className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-medium text-[15px] text-pz-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]"
            >
              {PRICING.compareLabel}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </Container>
    </section>
  )
}

function CycleButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-5 font-medium text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]',
        active ? 'bg-pz-ink text-white' : 'text-zinc-600 hover:text-pz-ink'
      )}
    >
      {children}
    </button>
  )
}

function PlanCard({ plan, cycle }: { plan: HomePlan; cycle: BillingCycle }) {
  const price = displayPrice(plan, cycle)

  return (
    <li
      className={cn(
        'row-span-5 grid grid-rows-subgrid gap-y-0 rounded-[24px] p-6',
        plan.highlighted
          ? 'border-2 border-transparent shadow-[0_24px_48px_-24px_rgba(124,58,237,0.35)] [background:linear-gradient(#fff,#fff)_padding-box,linear-gradient(135deg,var(--pz-accent-muted),var(--pz-accent-gold))_border-box]'
          : 'border border-zinc-200 bg-white'
      )}
    >
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h3 className="font-medium text-[17px] text-pz-ink tracking-tight">{plan.name}</h3>
        {plan.badge && (
          <span className="rounded-full bg-[var(--pz-accent)] px-2.5 py-1 font-medium text-[11px] text-white">
            {plan.badge}
          </span>
        )}
      </div>

      <div className="mt-5">
        <p className="flex items-baseline gap-1">
          <span className="font-medium text-[40px] text-pz-ink tabular-nums leading-none tracking-[-0.03em]">
            {price.amount}
          </span>
          {price.period && <span className="text-[15px] text-zinc-500">{price.period}</span>}
        </p>
        {price.note && <p className="mt-2 text-[13px] text-zinc-500">{price.note}</p>}
      </div>

      <p className="mt-4 text-[14px] text-zinc-500 leading-relaxed">{plan.tagline}</p>

      <div className="mt-6">
        <ButtonLink
          href={planCtaHref(plan, cycle)}
          variant={plan.highlighted ? 'primary' : 'secondary'}
          className="w-full"
        >
          {plan.ctaLabel}
        </ButtonLink>
      </div>

      <ul className="mt-6 space-y-3 border-zinc-100 border-t pt-6">
        {plan.features.map((feature) => (
          <li
            key={feature.text}
            className={cn(
              'flex items-start gap-2.5 text-[14px] leading-snug',
              feature.included ? 'text-pz-ink' : 'text-zinc-400'
            )}
          >
            {feature.included ? (
              <Check
                className="mt-0.5 size-4 shrink-0 text-[var(--pz-accent)]"
                aria-hidden="true"
              />
            ) : (
              <Minus className="mt-0.5 size-4 shrink-0 text-zinc-300" aria-hidden="true" />
            )}
            <span>
              {!feature.included && <span className="sr-only">Not included: </span>}
              {feature.text}
            </span>
          </li>
        ))}
      </ul>
    </li>
  )
}
