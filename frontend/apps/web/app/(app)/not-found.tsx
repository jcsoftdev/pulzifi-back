import { cn } from '@workspace/ui/lib/utils'
import { ArrowRight } from 'lucide-react'
import { ButtonLink, Container, headingClass, SiteShell } from '@/features/home'

export default function NotFound() {
  return (
    <SiteShell footerCta={false}>
      <section className="py-24 sm:py-32">
        <Container className="flex flex-col items-center text-center">
          <p className="font-medium text-[var(--pz-accent)] text-sm">404</p>
          <h1 className={cn(headingClass, 'mt-3 text-[2.5rem] sm:text-5xl')}>Page not found</h1>
          <p className="mt-4 max-w-[420px] text-base text-zinc-500 leading-relaxed">
            The page you’re looking for doesn’t exist or has moved.
          </p>
          <ButtonLink href="/" className="mt-8">
            Go to home
            <ArrowRight className="size-4" aria-hidden="true" />
          </ButtonLink>
        </Container>
      </section>
    </SiteShell>
  )
}
