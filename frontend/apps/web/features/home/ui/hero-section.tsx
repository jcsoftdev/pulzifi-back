import { cn } from '@workspace/ui/lib/utils'
import { ArrowRight, Check, Mail, Minus, Plus, Radar, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { CTA, DEMO, HERO } from '../domain/content'
import { SlackIcon, TeamsIcon } from './brand-icons'
import { ButtonLink, Container, headingClass, IconChip, MockWindow } from './primitives'

export function HeroSection() {
  return (
    <section className="pt-12 pb-12 sm:pt-20 sm:pb-16">
      <Container className="flex flex-col items-center text-center">
        <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pr-3.5 pl-1 text-[13px] text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <span className="rounded-full bg-[var(--pz-accent)] px-2 py-0.5 font-medium text-[11px] text-white uppercase tracking-wide">
            New
          </span>
          <span>
            {HERO.eyebrow}
            <span className="hidden sm:inline"> {HERO.eyebrowSuffix}</span>
          </span>
        </p>

        <h1
          className={cn(
            headingClass,
            'mt-6 max-w-[880px] text-[2.25rem] min-[400px]:text-[2.5rem] sm:text-[3.4rem] lg:text-[4.25rem]'
          )}
        >
          {HERO.headlineStart} <IconChip icon={Radar} /> {HERO.headlineEnd}{' '}
          <span className="text-[var(--pz-accent)]">{HERO.headlineHighlight}</span>
        </h1>

        <p className="mt-5 max-w-[620px] text-pretty text-base text-zinc-500 leading-relaxed sm:text-lg">
          {HERO.subheadline}
        </p>

        <div className="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
          <ButtonLink href={CTA.primaryHref}>
            {CTA.primaryLabel}
            <ArrowRight className="size-4" aria-hidden="true" />
          </ButtonLink>
          <ButtonLink href={HERO.secondaryHref} variant="secondary">
            {HERO.secondaryLabel}
          </ButtonLink>
        </div>
        <p className="mt-4 text-balance text-[13px] text-zinc-500">{HERO.riskNote}</p>
      </Container>

      <Container className="mt-14 sm:mt-16">
        <div
          role="img"
          aria-label="Product preview: Pulzifi detects a competitor price change, explains what it means with AI, and sends the alert to Slack, Teams and email."
          className="grid gap-4 lg:grid-cols-3"
        >
          <Panel className="hidden lg:block">
            <ChangeDetectedCard />
          </Panel>
          <Panel highlight>
            <InsightCard />
          </Panel>
          <Panel className="hidden lg:block">
            <AlertsCard />
          </Panel>
        </div>
      </Container>
    </section>
  )
}

function Panel({
  children,
  highlight = false,
  className,
}: {
  children: ReactNode
  highlight?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        'relative h-[330px] overflow-hidden rounded-[28px] px-5 pt-7 sm:h-[360px] sm:px-8 sm:pt-9 lg:px-6',
        highlight
          ? 'mx-auto w-full max-w-[520px] bg-[var(--pz-accent-pale)] lg:max-w-none'
          : 'bg-zinc-100',
        className
      )}
    >
      {children}
    </div>
  )
}

function ChangeDetectedCard() {
  return (
    <MockWindow title={DEMO.site} className="h-[420px]">
      <div className="space-y-4 p-5 text-left">
        <div className="flex items-center justify-between">
          <span className="font-medium text-pz-ink text-sm">Change detected</span>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-500">
            2 min ago
          </span>
        </div>
        <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-4">
          <p className="text-xs text-zinc-500">Pro plan</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-sm text-zinc-400 line-through">$89</span>
            <span className="font-semibold text-2xl text-pz-ink tracking-tight">$69</span>
            <span className="text-xs text-zinc-500">/month</span>
          </p>
        </div>
        <ul className="space-y-1.5 font-mono text-[12px]">
          <DiffLine kind="removed">$89 / month</DiffLine>
          <DiffLine kind="added">$69 / month</DiffLine>
          <DiffLine kind="added">Start Free, Upgrade Anytime</DiffLine>
        </ul>
      </div>
    </MockWindow>
  )
}

function DiffLine({ kind, children }: { kind: 'added' | 'removed'; children: ReactNode }) {
  const added = kind === 'added'
  const Icon = added ? Plus : Minus
  return (
    <li
      className={cn(
        'flex items-center gap-2 rounded-md px-2 py-1.5',
        added ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span className="truncate">{children}</span>
    </li>
  )
}

function InsightCard() {
  return (
    <MockWindow title={DEMO.insightTitle} className="h-[440px]">
      <div className="space-y-4 p-5 text-left">
        <div className="flex items-center justify-between gap-3">
          <span className="truncate text-xs text-zinc-500">{DEMO.site}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--pz-accent-tint)] px-2 py-0.5 font-medium text-[11px] text-[var(--pz-accent)]">
            <span className="size-1.5 rounded-full bg-[var(--pz-accent)] motion-safe:animate-pulse" />
            {DEMO.insightBadge}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <ImpactGauge />
          <div>
            <p className="text-xs text-zinc-500">Business impact</p>
            <p className="font-semibold text-lg text-pz-ink tracking-tight">High priority</p>
          </div>
        </div>

        <p className="flex items-start gap-2 rounded-xl bg-zinc-50 p-3 font-medium text-[13px] text-pz-ink">
          <Zap
            className="mt-0.5 size-3.5 shrink-0 text-[var(--pz-accent-gold)]"
            aria-hidden="true"
          />
          {DEMO.change}
        </p>

        <p className="line-clamp-3 text-[13px] text-zinc-500 leading-relaxed">{DEMO.analysis}</p>

        <div className="flex flex-wrap gap-2">
          {DEMO.actions.map((action) => (
            <span
              key={action}
              className="rounded-full border border-zinc-200 px-3 py-1 text-[12px] text-zinc-600"
            >
              {action}
            </span>
          ))}
          <span className="rounded-full bg-pz-ink px-3 py-1 text-[12px] text-white">
            Take action
          </span>
        </div>
      </div>
    </MockWindow>
  )
}

function ImpactGauge() {
  // Semicircle arc, 80% filled.
  const radius = 26
  const arc = Math.PI * radius
  return (
    <svg viewBox="0 0 64 36" className="h-9 w-16 shrink-0" aria-hidden="true">
      <path
        d="M6 32 A26 26 0 0 1 58 32"
        fill="none"
        stroke="#e4e4e7"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M6 32 A26 26 0 0 1 58 32"
        fill="none"
        stroke="var(--pz-accent)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${arc * 0.8} ${arc}`}
      />
    </svg>
  )
}

const ALERTS = [
  {
    channel: 'Slack',
    detail: '#competitive-intel',
    icon: <SlackIcon className="size-4" />,
    color: '#4A154B',
  },
  {
    channel: 'Microsoft Teams',
    detail: 'Growth team',
    icon: <TeamsIcon className="size-4" />,
    color: '#5059C9',
  },
  {
    channel: 'Email',
    detail: 'Pricing digest',
    icon: <Mail className="size-4" aria-hidden="true" />,
    color: 'var(--pz-ink)',
  },
]

function AlertsCard() {
  return (
    <MockWindow title="Alerts" className="h-[420px]">
      <div className="space-y-3 p-5 text-left">
        <p className="font-medium text-pz-ink text-sm">Delivered to your team</p>
        <ul className="space-y-2">
          {ALERTS.map((alert) => (
            <li
              key={alert.channel}
              className="flex items-center gap-3 rounded-xl border border-zinc-100 p-3"
            >
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-zinc-50"
                style={{
                  color: alert.color,
                }}
              >
                {alert.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-[13px] text-pz-ink">
                  {alert.channel}
                </span>
                <span className="block truncate text-[12px] text-zinc-500">{alert.detail}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                <Check className="size-3" aria-hidden="true" />
                Sent
              </span>
            </li>
          ))}
        </ul>
        <p className="rounded-xl bg-zinc-50 p-3 text-[12px] text-zinc-500">
          Tagged <span className="font-medium text-pz-ink">High priority</span> · Pricing
        </p>
      </div>
    </MockWindow>
  )
}
