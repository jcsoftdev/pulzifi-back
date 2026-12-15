import { cn } from '@workspace/ui/lib/utils'
import {
  ArrowRight,
  ChartLine,
  Lightbulb,
  type LucideIcon,
  Megaphone,
  Sparkles,
  Target,
  TrendingDown,
  TriangleAlert,
} from 'lucide-react'
import { AI_INTELLIGENCE, CTA } from '../domain/content'
import { ButtonLink, Container, Eyebrow, h2Class, IconChip } from './primitives'

const LENS_ICONS: Record<(typeof AI_INTELLIGENCE.lenses)[number]['icon'], LucideIcon> = {
  marketing: Megaphone,
  pricing: ChartLine,
  opportunity: Target,
  risk: TriangleAlert,
}

export function AiSection() {
  return (
    // biome-ignore lint/correctness/useUniqueElementIds: static nav anchor ID
    <section id="ai-intelligence" className="scroll-mt-20 bg-zinc-50 py-20 sm:py-28">
      <Container className="flex flex-col items-center text-center">
        <InsightKey />

        <Eyebrow className="mt-10">{AI_INTELLIGENCE.eyebrow}</Eyebrow>
        <h2 className={cn(h2Class, 'mt-3 max-w-[820px]')}>
          {AI_INTELLIGENCE.headlineStart}{' '}
          <span className="block">
            {AI_INTELLIGENCE.headlineEnd} <IconChip icon={Lightbulb} />{' '}
            <span className="text-[var(--pz-accent)]">{AI_INTELLIGENCE.headlineHighlight}</span>
          </span>
        </h2>
        <p className="mt-5 max-w-[640px] text-pretty text-base text-zinc-500 leading-relaxed sm:text-lg">
          {AI_INTELLIGENCE.subheadline}
        </p>
        <div className="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
          <ButtonLink href={CTA.primaryHref}>
            {CTA.primaryLabel}
            <ArrowRight className="size-4" aria-hidden="true" />
          </ButtonLink>
          <ButtonLink href={AI_INTELLIGENCE.secondaryHref} variant="secondary">
            {AI_INTELLIGENCE.secondaryLabel}
          </ButtonLink>
        </div>

        <ul className="mt-16 grid w-full gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
          {AI_INTELLIGENCE.lenses.map((lens) => {
            const Icon = LENS_ICONS[lens.icon]
            return (
              <li key={lens.title} className="rounded-2xl border border-zinc-200 bg-white p-6">
                <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--pz-accent-tint)] text-[var(--pz-accent)]">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-medium text-[17px] text-pz-ink tracking-tight">
                  {lens.title}
                </h3>
                <p className="mt-2 text-[15px] text-zinc-500 leading-relaxed">{lens.description}</p>
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}

/** Decorative "key" graphic: an AI badge attached to the price change it explains. */
function InsightKey() {
  return (
    <div aria-hidden="true" className="flex items-center">
      <div className="relative z-10 flex size-24 items-center justify-center rounded-full border border-zinc-200 bg-[radial-gradient(circle_at_30%_25%,#ffffff,#f4f4f5_60%,#e4e4e7)] shadow-[0_18px_40px_-16px_rgba(19,19,19,0.35)] sm:size-28">
        <span className="flex size-12 items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--pz-accent),var(--pz-accent-muted))] text-white shadow-[var(--pz-shadow-accent)] sm:size-14">
          <Sparkles className="size-6" />
        </span>
      </div>
      <div className="-ml-4 flex h-14 items-center gap-2 rounded-r-full rounded-l-md border border-zinc-200 bg-white pr-5 pl-8 shadow-[0_12px_28px_-16px_rgba(19,19,19,0.3)]">
        <TrendingDown className="size-4 text-[var(--pz-accent)]" />
        <span className="font-medium text-pz-ink text-sm tabular-nums">$89 → $69</span>
        <span className="text-xs text-zinc-500">/mo</span>
      </div>
    </div>
  )
}
