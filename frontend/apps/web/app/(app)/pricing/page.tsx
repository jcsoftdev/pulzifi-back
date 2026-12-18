import { AuthApi } from '@workspace/services'
import { extractTenantFromHostname } from '@workspace/shared-http'
import type { Metadata } from 'next'
import { isRedirectError } from 'next/dist/client/components/redirect-error'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { JsonLd } from '@/components/json-ld'
import { buildApexRedirectUrl } from '@/features/auth/application/redirect-authenticated.server'
import {
  FaqSection,
  PRICING_FAQ,
  PRICING_PAGE,
  PricingSection,
  SiteShell,
  schemaOffers,
} from '@/features/home'
import { loadHomePlans } from '@/features/home/application/load-plans'

export const metadata: Metadata = {
  title: 'Pricing — Simple, Transparent Plans',
  description:
    'Simple, transparent plans for AI-powered competitive intelligence. Monitor more pages, unlock deeper AI insights, and scale alerts as your team grows. No hidden fees.',
  alternates: {
    canonical: '/pricing',
  },
  openGraph: {
    title: 'Pricing — Pulzifi',
    description:
      'Simple, transparent pricing for AI-powered competitive intelligence. Start with a free trial, then scale pages, AI insights, and alerts as your team grows.',
    type: 'website',
    siteName: 'Pulzifi',
    url: '/pricing',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Pulzifi — Simple, Transparent Pricing',
      },
    ],
  },
  twitter: {
    title: 'Pricing — Pulzifi',
    description:
      'Simple, transparent pricing for AI-powered competitive intelligence. Start with a free trial, then scale pages, AI insights, and alerts as your team grows.',
    card: 'summary_large_image',
    site: '@pulzifi',
    creator: '@pulzifi',
    images: [
      '/opengraph-image',
    ],
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default async function PricingPage() {
  const headersList = await headers()
  const hostname = headersList.get('x-forwarded-host') || headersList.get('host') || ''
  const tenant = extractTenantFromHostname(hostname)
  const protocol = (() => {
    const p = headersList.get('x-forwarded-proto')
    return p ? `${p}:` : 'http:'
  })()

  if (tenant) {
    try {
      await AuthApi.getCurrentUser()
      redirect('/workspaces')
    } catch (error: unknown) {
      if (isRedirectError(error)) throw error
      // Anonymous on a tenant subdomain — bounce to the apex public site.
      redirect(buildApexRedirectUrl(hostname, protocol, tenant, '/'))
    }
  }

  // Plans (names, features) come from the CMS `plans` collection; prices from
  // public.plans (Stripe). The page layout itself lives in code.
  const plans = await loadHomePlans()
  const offers = schemaOffers(plans)
  const baseUrl = process.env.NEXT_PUBLIC_APP_BASE_URL || 'https://pulzifi.com'

  // BreadcrumbList — Home → Pricing, matching blog/[slug]/page.tsx pattern.
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: baseUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Pricing',
        item: `${baseUrl}/pricing`,
      },
    ],
  }

  return (
    <SiteShell>
      <PricingSection
        plans={plans}
        copy={PRICING_PAGE}
        heading="h1"
        showCompareLink={false}
        className="pt-14 sm:pt-20"
      />
      <FaqSection faq={PRICING_FAQ} />

      {offers.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: 'Pulzifi',
            description:
              'AI-powered competitive intelligence and website change monitoring. Plans scale pages monitored, AI insights, and alerts.',
            brand: {
              '@type': 'Brand',
              name: 'Pulzifi',
            },
            url: `${baseUrl}/pricing`,
            offers,
          }}
        />
      )}
      <JsonLd data={breadcrumbJsonLd} />
    </SiteShell>
  )
}
