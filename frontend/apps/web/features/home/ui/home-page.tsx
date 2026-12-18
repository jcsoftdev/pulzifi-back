import type { HomePlan } from '../domain/pricing'
import { AiSection } from './ai-section'
import { ChannelsStrip } from './channels-strip'
import { FaqSection } from './faq-section'
import { HeroSection } from './hero-section'
import { HowItWorksSection } from './how-it-works-section'
import { PricingSection } from './pricing-section'
import { SiteShell } from './site-shell'
import { UseCasesSection } from './use-cases-section'

export function HomePage({ plans }: { plans: HomePlan[] }) {
  return (
    <SiteShell>
      <HeroSection />
      <ChannelsStrip />
      <HowItWorksSection />
      <AiSection />
      <UseCasesSection />
      <PricingSection plans={plans} />
      <FaqSection />
    </SiteShell>
  )
}
