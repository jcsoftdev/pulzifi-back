'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { CHANNELS } from '../domain/content'
import { CHANNEL_LIST } from './brand-icons'
import { Container } from './primitives'

export function ChannelsStrip() {
  const trackRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const update = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    setCanPrev(el.scrollLeft > 4)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    update()
    el.addEventListener('scroll', update, {
      passive: true,
    })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [
    update,
  ])

  const scroll = (direction: 1 | -1) => {
    const el = trackRef.current
    if (!el) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({
      left: direction * el.clientWidth * 0.7,
      behavior: reduced ? 'auto' : 'smooth',
    })
  }

  return (
    <section aria-labelledby={titleId} className="border-zinc-100 border-y bg-white py-10">
      <Container>
        <h2 id={titleId} className="text-center text-sm text-zinc-500">
          {CHANNELS.label}
        </h2>
        <div className="mt-5 flex items-center gap-4 sm:mt-6">
          <ArrowButton direction="prev" disabled={!canPrev} onClick={() => scroll(-1)} />
          <div
            ref={trackRef}
            className="min-w-0 flex-1 sm:overflow-x-auto sm:[mask-image:linear-gradient(to_right,transparent,black_32px,black_calc(100%-32px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <ul className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1 sm:w-max sm:flex-nowrap sm:gap-6 sm:px-6">
              {CHANNEL_LIST.map((channel) => (
                <li
                  key={channel.name}
                  className="flex h-11 shrink-0 items-center gap-2 px-2.5 text-zinc-700 sm:h-12 sm:gap-2.5 sm:px-3"
                >
                  {channel.render('size-5 shrink-0 sm:size-6')}
                  <span className="whitespace-nowrap font-medium text-[14px] tracking-tight sm:text-[15px]">
                    {channel.name}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <ArrowButton direction="next" disabled={!canNext} onClick={() => scroll(1)} />
        </div>
      </Container>
    </section>
  )
}

function ArrowButton({
  direction,
  disabled,
  onClick,
}: {
  direction: 'prev' | 'next'
  disabled: boolean
  onClick: () => void
}) {
  const Icon = direction === 'prev' ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={direction === 'prev' ? 'Show previous channels' : 'Show more channels'}
      className="hidden size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-pz-ink sm:inline-flex text-white transition-colors duration-200 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-400"
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  )
}
