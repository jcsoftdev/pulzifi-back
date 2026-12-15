import { cn } from '@workspace/ui/lib/utils'
import {
  ArrowRight,
  BellRing,
  Check,
  CircleQuestionMark,
  Globe,
  Link2,
  type LucideIcon,
  Mail,
  SlidersHorizontal,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { CTA, DEMO, HOW_IT_WORKS } from '../domain/content'
import { SlackIcon, TeamsIcon } from './brand-icons'
import { ButtonLink, Container, Eyebrow, h2Class, IconChip } from './primitives'

const STEP_ICONS: Record<(typeof HOW_IT_WORKS.steps)[number]['icon'], LucideIcon> = {
  link: Link2,
  rules: SlidersHorizontal,
  ai: Sparkles,
  alerts: BellRing,
}

export function HowItWorksSection() {
  return (
    // biome-ignore lint/correctness/useUniqueElementIds: static nav anchor ID
    <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-28">
      <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <Eyebrow>{HOW_IT_WORKS.eyebrow}</Eyebrow>
          <h2 className={cn(h2Class, 'mt-3')}>
            {HOW_IT_WORKS.headlineStart} <IconChip icon={Target} />{' '}
            <span className="text-[var(--pz-accent)]">{HOW_IT_WORKS.headlineEnd}</span>
          </h2>
          <p className="mt-4 max-w-[480px] text-base text-zinc-500 leading-relaxed sm:text-lg">
            {HOW_IT_WORKS.subheadline}
          </p>

          <ol className="mt-8 space-y-3">
            {HOW_IT_WORKS.steps.map((step) => {
              const Icon = STEP_ICONS[step.icon]
              return (
                <li
                  key={step.title}
                  className="flex items-start gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-pz-ink">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-medium text-[16px] text-pz-ink">{step.title}</span>
                    <span className="mt-0.5 block text-[15px] text-zinc-500 leading-relaxed">
                      {step.description}
                    </span>
                  </span>
                </li>
              )
            })}
          </ol>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink href={CTA.primaryHref}>
              {CTA.primaryLabel}
              <ArrowRight className="size-4" aria-hidden="true" />
            </ButtonLink>
            <Link
              href="#faq"
              className="inline-flex h-11 items-center gap-2 rounded-full px-3 font-medium text-[15px] text-zinc-600 transition-colors hover:text-pz-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]"
            >
              <CircleQuestionMark className="size-4" aria-hidden="true" />
              {HOW_IT_WORKS.faqLabel}
            </Link>
          </div>
        </div>

        <SetupMock />
      </Container>
    </section>
  )
}

const FREQUENCIES = [
  '5 min',
  '1 hour',
  'Daily',
  'Weekly',
]

function SetupMock() {
  return (
    <div
      role="img"
      aria-label="Preview of adding a page to Pulzifi: paste a URL, pick how often to check it, and choose where alerts go."
      className="rounded-[28px] bg-zinc-100 p-4 sm:p-8"
    >
      <div className="rounded-[24px] bg-[linear-gradient(135deg,var(--pz-accent-muted),#e4e4e7_45%,var(--pz-accent-gold))] p-[1.5px] shadow-[0_24px_48px_-24px_rgba(19,19,19,0.25)]">
        <div className="space-y-6 rounded-[22.5px] bg-white p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium text-lg text-pz-ink tracking-tight">Add a page</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pz-accent-tint)] px-2.5 py-1 font-medium text-[12px] text-[var(--pz-accent)]">
              <Zap className="size-3" aria-hidden="true" />
              Setup in under 60s
            </span>
          </div>

          <Field label="Page URL">
            <div className="flex h-11 items-center gap-2 rounded-xl border border-zinc-200 px-3 text-[15px] text-pz-ink">
              <Globe className="size-4 text-zinc-400" aria-hidden="true" />
              {DEMO.site}
            </div>
          </Field>

          <Field label="Check every">
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-zinc-100 p-1">
              {FREQUENCIES.map((freq) => (
                <span
                  key={freq}
                  className={cn(
                    'rounded-lg py-2 text-center text-[13px]',
                    freq === '1 hour'
                      ? 'bg-white font-medium text-pz-ink shadow-sm'
                      : 'text-zinc-500'
                  )}
                >
                  {freq}
                </span>
              ))}
            </div>
          </Field>

          <Field label="Notify via">
            <div className="flex flex-wrap gap-2">
              <ChannelChip icon={<SlackIcon className="size-3.5" />} label="Slack" />
              <ChannelChip icon={<Mail className="size-3.5" aria-hidden="true" />} label="Email" />
              <ChannelChip icon={<TeamsIcon className="size-3.5" />} label="Teams" />
            </div>
          </Field>

          <div className="flex h-11 items-center justify-center rounded-full bg-pz-ink font-medium text-[15px] text-white">
            Start monitoring
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-medium text-[13px] text-zinc-500">{label}</p>
      {children}
    </div>
  )
}

function ChannelChip({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 py-1.5 pr-3 pl-2.5 text-[13px] text-pz-ink">
      {icon}
      {label}
      <Check className="size-3.5 text-[var(--pz-accent)]" aria-hidden="true" />
    </span>
  )
}
