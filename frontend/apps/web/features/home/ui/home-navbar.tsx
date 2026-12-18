'use client'

import { cn } from '@workspace/ui/lib/utils'
import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useState } from 'react'
import { CTA, NAV_LINKS } from '../domain/content'
import { ButtonLink, Container, Logo } from './primitives'

export function HomeNavbar() {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const pathname = usePathname()
  const isCurrent = (href: string) => href === pathname

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
  }, [
    open,
  ])

  return (
    <header className="sticky top-0 z-40 border-zinc-200/70 border-b bg-white/80 backdrop-blur-md">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-pz-ink px-4 py-2 text-sm text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="Pulzifi home"
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]"
        >
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 p-1">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={isCurrent(link.href) ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-9 items-center rounded-full px-4 text-sm transition-colors duration-200 hover:bg-white hover:text-pz-ink hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]',
                    isCurrent(link.href) ? 'bg-white text-pz-ink shadow-sm' : 'text-zinc-600'
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <ButtonLink href={CTA.signinHref} variant="ghost" className="hidden sm:inline-flex">
            {CTA.signinLabel}
          </ButtonLink>
          <ButtonLink href={CTA.primaryHref} className="hidden h-10 px-5 text-sm sm:inline-flex">
            {CTA.primaryLabel}
          </ButtonLink>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-zinc-200 bg-white text-pz-ink transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)] lg:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </Container>

      <div id={menuId} hidden={!open} className="border-zinc-200 border-t bg-white lg:hidden">
        <Container className="py-4">
          <nav aria-label="Mobile">
            <ul className="flex flex-col">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={isCurrent(link.href) ? 'page' : undefined}
                    className={cn(
                      'flex h-12 items-center border-zinc-100 border-b text-base',
                      isCurrent(link.href) ? 'font-medium text-[var(--pz-accent)]' : 'text-pz-ink'
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ButtonLink href={CTA.signinHref} variant="secondary" onClick={() => setOpen(false)}>
              {CTA.signinLabel}
            </ButtonLink>
            <ButtonLink href={CTA.primaryHref} onClick={() => setOpen(false)} className="px-4">
              Start free
            </ButtonLink>
          </div>
        </Container>
      </div>
    </header>
  )
}
