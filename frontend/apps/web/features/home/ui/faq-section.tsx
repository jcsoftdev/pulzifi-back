'use client'

import { cn } from '@workspace/ui/lib/utils'
import { CircleQuestionMark, Minus, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { FAQ, type FaqContent } from '../domain/content'
import { Container, Eyebrow, h2Class, IconChip } from './primitives'

export function FaqSection({ faq = FAQ }: { faq?: FaqContent }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const baseId = useId()

  return (
    // biome-ignore lint/correctness/useUniqueElementIds: static nav anchor ID
    <section id="faq" className="scroll-mt-20 py-20 sm:py-28">
      <Container>
        <div className="mx-auto max-w-[640px] text-center">
          <Eyebrow>{faq.eyebrow}</Eyebrow>
          <h2 className={cn(h2Class, 'mt-3')}>
            {faq.headlineStart} <IconChip icon={CircleQuestionMark} /> {faq.headlineEnd}
          </h2>
          <p className="mt-4 text-base text-zinc-500 leading-relaxed sm:text-lg">
            {faq.subheadline}
          </p>
        </div>

        <ul className="mx-auto mt-12 max-w-[760px] space-y-3">
          {faq.items.map((item, index) => {
            const isOpen = openIndex === index
            const buttonId = `${baseId}-q-${index}`
            const panelId = `${baseId}-a-${index}`
            return (
              <li
                key={item.question}
                className={cn(
                  'rounded-2xl border bg-white transition-colors duration-200',
                  isOpen ? 'border-zinc-300' : 'border-zinc-200'
                )}
              >
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl p-5 text-left font-medium text-[16px] text-pz-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)] sm:text-[17px]"
                  >
                    {item.question}
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-200',
                        isOpen
                          ? 'border-pz-ink bg-pz-ink text-white'
                          : 'border-zinc-200 bg-white text-pz-ink'
                      )}
                    >
                      {isOpen ? <Minus className="size-4" /> : <Plus className="size-4" />}
                    </span>
                  </button>
                </h3>
                <div
                  id={panelId}
                  inert={!isOpen}
                  className={cn(
                    'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="px-5 pb-5 text-[15px] text-zinc-500 leading-relaxed sm:pr-16">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}
