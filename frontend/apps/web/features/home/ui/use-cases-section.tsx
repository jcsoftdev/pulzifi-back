'use client'

import { cn } from '@workspace/ui/lib/utils'
import { Building2, type LucideIcon, Rocket, ShoppingBag, UserRound } from 'lucide-react'
import { useId, useState } from 'react'
import { USE_CASES } from '../domain/content'
import { Container, h2Class } from './primitives'

const USE_CASE_ICONS: Record<(typeof USE_CASES.items)[number]['icon'], LucideIcon> = {
  founder: UserRound,
  ecommerce: ShoppingBag,
  agency: Building2,
  saas: Rocket,
}

export function UseCasesSection() {
  const [selected, setSelected] = useState(0)
  const detailId = useId()
  const active = USE_CASES.items[selected] ?? USE_CASES.items[0]
  const ActiveIcon = USE_CASE_ICONS[active.icon]

  return (
    <section id={USE_CASES.id} className="scroll-mt-20 py-20 sm:py-28">
      <Container>
        <div className="mx-auto max-w-[760px] text-center">
          <h2 className={h2Class}>
            {USE_CASES.headline}{' '}
            <span className="text-[var(--pz-accent)]">{USE_CASES.headlineHighlight}</span>
          </h2>
          <p className="mt-4 text-base text-zinc-500 leading-relaxed sm:text-lg">
            {USE_CASES.subheadline}
          </p>
        </div>

        <div className="mt-12 rounded-[28px] bg-zinc-100 p-2 sm:p-3">
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {USE_CASES.items.map((item, index) => {
              const Icon = USE_CASE_ICONS[item.icon]
              const isActive = index === selected
              return (
                <li key={item.title}>
                  <button
                    type="button"
                    onClick={() => setSelected(index)}
                    aria-pressed={isActive}
                    aria-controls={detailId}
                    className={cn(
                      'relative flex h-full w-full cursor-pointer items-center gap-4 overflow-hidden rounded-[20px] p-4 text-left sm:min-h-[148px] sm:flex-col sm:items-start sm:gap-0 transition-[background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)] sm:p-5',
                      isActive
                        ? 'bg-white shadow-[0_12px_28px_-14px_rgba(19,19,19,0.3)]'
                        : 'bg-white/55 hover:bg-white/90'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute inset-x-3 -bottom-10 h-16 rounded-full bg-[linear-gradient(90deg,var(--pz-accent-muted),var(--pz-accent-gold))] blur-2xl transition-opacity duration-300',
                        isActive ? 'opacity-70' : 'opacity-0'
                      )}
                    />
                    <span
                      className={cn(
                        'relative flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-200',
                        isActive ? 'bg-pz-ink text-white' : 'bg-white text-zinc-600'
                      )}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="relative block sm:mt-5">
                      <span className="block font-medium text-[15px] text-pz-ink leading-snug">
                        {item.title}
                      </span>
                      <span className="mt-1 block text-[13px] text-zinc-500 leading-snug">
                        {item.tagline}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>

          <div
            id={detailId}
            aria-live="polite"
            className="mt-2 flex flex-col gap-4 rounded-[20px] bg-white p-6 sm:mt-3 sm:flex-row sm:items-start sm:gap-6 sm:p-8"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--pz-accent-tint)] text-[var(--pz-accent)]">
              <ActiveIcon className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-medium text-pz-ink text-xl tracking-tight">{active.title}</h3>
              <p className="mt-2 max-w-[760px] text-base text-zinc-500 leading-relaxed">
                {active.description}
              </p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
