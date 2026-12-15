import { AuthApi } from '@workspace/services'
import { extractTenantFromHostname } from '@workspace/shared-http'
import type { Metadata } from 'next'
import { isRedirectError } from 'next/dist/client/components/redirect-error'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { JsonLd } from '@/components/json-ld'
import { buildApexRedirectUrl } from '@/features/auth/application/redirect-authenticated.server'
import { HOME_FAQ, HomePage } from '@/features/home'
import { loadHomePlans } from '@/features/home/application/load-plans'

export const metadata: Metadata = {
  title: 'Pulzifi — AI-Powered Competitive Intelligence & Website Monitoring',
  description:
    'Track any competitor site for pricing, copy, and visual changes. Pulzifi turns each change into an AI strategic insight, delivered to Slack or email — automatically, 24/7.',
  keywords: [
    'competitive intelligence',
    'website monitoring',
    'AI insights',
    'competitor tracking',
    'market intelligence',
    'change detection',
    'competitive analysis',
    'price monitoring',
    'web scraping',
    'business intelligence',
  ],
  authors: [
    {
      name: 'Pulzifi',
    },
  ],
  creator: 'Pulzifi',
  openGraph: {
    title: 'Pulzifi — AI-Powered Competitive Intelligence & Website Monitoring',
    description:
      'Track any competitor site for pricing, copy, and visual changes. Pulzifi turns each change into an AI strategic insight, delivered to Slack or email — automatically, 24/7.',
    type: 'website',
    siteName: 'Pulzifi',
    images: [
      {
        url: '/images/landing/hero-dashboard.png',
        width: 1200,
        height: 630,
        alt: 'Pulzifi Dashboard — AI-Powered Competitive Intelligence',
      },
    ],
  },
  twitter: {
    title: 'Pulzifi — AI-Powered Competitive Intelligence',
    description:
      'Monitor competitor sites for text and visual changes. Pulzifi turns each one into an AI insight in Slack — know what rivals do before it impacts your business.',
    card: 'summary_large_image',
    site: '@pulzifi',
    creator: '@pulzifi',
    images: [
      '/images/landing/hero-dashboard.png',
    ],
  },
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
}

export default async function Page() {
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
      // Anonymous on a tenant subdomain — subdomains require auth, so bounce to
      // the apex marketing/login instead of rendering the landing under a tenant.
      redirect(buildApexRedirectUrl(hostname, protocol, tenant, '/'))
    }
  }

  // Organization + WebSite JSON-LD are emitted by layout.tsx (shared across all
  // pages).  Only page-specific structured data is added here.
  const baseUrl = process.env.NEXT_PUBLIC_APP_BASE_URL || 'https://pulzifi.com'
  const plans = await loadHomePlans()

  return (
    <>
      <HomePage plans={plans} />

      {/* SoftwareApplication: no hardcoded offers — pricing/page.tsx emits
          CMS-sourced Product+Offer structured data that stays in sync. */}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'Pulzifi',
          url: baseUrl,
          publisher: {
            '@id': `${baseUrl}/#organization`,
          },
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          description:
            'AI-powered competitive intelligence platform that monitors websites for changes and delivers strategic insights.',
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: HOME_FAQ.items.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        }}
      />
    </>
  )
}
