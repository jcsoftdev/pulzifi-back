import type { ReactNode } from 'react'
import { HomeFooter } from './home-footer'
import { HomeNavbar } from './home-navbar'

const SMOOTH_ANCHOR_CSS =
  '@media (prefers-reduced-motion: no-preference){html{scroll-behavior:smooth}}'

/** Navbar + footer shared by every public marketing page. */
export function SiteShell({
  children,
  footerCta = true,
}: {
  children: ReactNode
  /** Show the closing "Start winning" band in the footer. */
  footerCta?: boolean
}) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-white text-pz-ink">
      <style>{SMOOTH_ANCHOR_CSS}</style>
      <HomeNavbar />
      {/* biome-ignore lint/correctness/useUniqueElementIds: skip-link target */}
      <main id="main" className="flex-1">
        {children}
      </main>
      <HomeFooter showCta={footerCta} />
    </div>
  )
}
