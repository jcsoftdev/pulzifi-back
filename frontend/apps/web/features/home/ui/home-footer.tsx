import { cn } from '@workspace/ui/lib/utils'
import { ArrowRight, ArrowUpRight, Linkedin, Twitter, Zap } from 'lucide-react'
import Link from 'next/link'
import { CTA, FINAL_CTA, FOOTER } from '../domain/content'
import { ButtonLink, Container, h2Class, IconChip, Logo } from './primitives'

const SOCIAL_ICONS = {
  twitter: Twitter,
  linkedin: Linkedin,
} as const

/** Site footer. `showCta` adds the closing "Start winning" band above the links. */
export function HomeFooter({ showCta = true }: { showCta?: boolean }) {
  const year = new Date().getFullYear()

  return (
    <footer className="pt-6 pb-5 sm:pb-8">
      <Container>
        <div className="rounded-[32px] bg-zinc-100 p-2 sm:p-3">
          {showCta && (
            <div className="flex flex-col items-center px-4 py-14 text-center sm:py-20">
              <h2 className={h2Class}>
                {FINAL_CTA.headlineStart} <IconChip icon={Zap} />{' '}
                <span className="text-[var(--pz-accent)]">{FINAL_CTA.headlineHighlight}</span>
              </h2>
              <p className="mt-4 text-[15px] text-zinc-500">{FINAL_CTA.subtext}</p>
              <div className="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
                <ButtonLink href={CTA.primaryHref}>
                  {CTA.primaryLabel}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink href={FINAL_CTA.secondaryHref} variant="secondary">
                  {FINAL_CTA.secondaryLabel}
                </ButtonLink>
              </div>
            </div>
          )}

          <div className="grid gap-10 rounded-[24px] bg-white p-6 sm:p-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <div>
              <Logo className="text-[26px]" />
              <p className="mt-3 max-w-[280px] text-[15px] text-zinc-500 leading-relaxed">
                {FOOTER.tagline}
              </p>
              <ul className="mt-6 flex gap-2">
                {FOOTER.social.map((item) => {
                  const Icon = SOCIAL_ICONS[item.platform]
                  return (
                    <li key={item.platform}>
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={item.label}
                        className="flex size-11 items-center justify-center rounded-full border border-zinc-200 text-pz-ink transition-colors duration-200 hover:bg-pz-ink hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]"
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </a>
                    </li>
                  )
                })}
              </ul>
            </div>

            <nav aria-label="Footer" className="grid gap-8 sm:grid-cols-3">
              {FOOTER.groups.map((group) => (
                <div key={group.heading}>
                  <h3 className="font-medium text-[13px] text-zinc-400 uppercase tracking-wider">
                    {group.heading}
                  </h3>
                  <ul className="mt-3">
                    {group.links.map((link, index) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className={cn(
                            'group flex h-11 items-center justify-between border-zinc-100 border-b text-[15px] text-pz-ink transition-colors duration-200 hover:text-[var(--pz-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]',
                            index === group.links.length - 1 && 'border-b-0'
                          )}
                        >
                          {link.label}
                          <ArrowUpRight
                            className="size-4 text-zinc-300 transition-colors duration-200 group-hover:text-[var(--pz-accent)]"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          <p className="px-4 pt-5 pb-3 text-center text-[13px] text-zinc-500 sm:text-left">
            © {year} Pulzifi. All rights reserved.
          </p>
        </div>
      </Container>
    </footer>
  )
}
