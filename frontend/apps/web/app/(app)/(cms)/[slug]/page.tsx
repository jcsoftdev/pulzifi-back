import { extractTenantFromHostname, safeCallbackPath } from '@workspace/shared-http'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound, permanentRedirect } from 'next/navigation'
import {
  redirectAuthenticatedUser,
  requireAuthOnSubdomain,
} from '@/features/auth/application/redirect-authenticated.server'
import { BlocksRenderer } from '@/features/cms'
import { SiteFooter, SiteNavbar } from '@/features/home'
import { getPayloadClient } from '@/lib/payload'

export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{
    slug: string
  }>
  searchParams: Promise<{
    callbackUrl?: string | string[]
  }>
}

export async function generateStaticParams() {
  if (process.env.NEXT_PHASE === 'phase-production-build') return []
  try {
    const payload = await getPayloadClient()
    const pages = await payload.find({
      collection: 'pages',
      where: {
        _status: {
          equals: 'published',
        },
      },
      select: {
        slug: true,
      },
      limit: 1000,
    })
    return pages.docs.map((page: { slug?: string | null }) => ({
      slug: page.slug,
    }))
  } catch {
    return []
  }
}

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const { slug } = await params
  try {
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: 'pages',
      where: {
        slug: {
          equals: slug,
        },
        _status: {
          equals: 'published',
        },
      },
      limit: 1,
      depth: 1,
    })
    const page = result.docs[0] as
      | {
          title?: string
          meta?: {
            title?: string
            description?: string
            image?: {
              url?: string | null
              alt?: string | null
              width?: number | null
              height?: number | null
            } | null
          }
        }
      | undefined
    if (!page) return {}
    const title = page.meta?.title ?? page.title
    const description = page.meta?.description ?? undefined
    const canonical = `/${slug}`
    const ogImage = page.meta?.image?.url
      ? [
          {
            url: page.meta.image.url,
            width: page.meta.image.width ?? 1200,
            height: page.meta.image.height ?? 630,
            alt: page.meta.image.alt ?? title ?? 'Pulzifi',
          },
        ]
      : [
          {
            url: '/opengraph-image',
            width: 1200,
            height: 630,
            alt: title ?? 'Pulzifi',
          },
        ]
    return {
      title,
      description,
      alternates: {
        canonical,
      },
      openGraph: {
        title: title ?? undefined,
        description,
        type: 'website',
        siteName: 'Pulzifi',
        url: canonical,
        images: ogImage,
      },
      twitter: {
        title: title ?? undefined,
        description,
        card: 'summary_large_image',
        images: ogImage.map((i) => i.url),
      },
      robots: {
        index: true,
        follow: true,
      },
    }
  } catch {
    return {}
  }
}

export default async function DynamicPage({ params, searchParams }: Props) {
  const { slug } = await params
  // The home page is built in code now (features/home); the old CMS `home`
  // doc would otherwise still render at /home with the previous design.
  if (slug === 'home') permanentRedirect('/')
  let page: Record<string, unknown> | null = null
  try {
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: 'pages',
      where: {
        slug: {
          equals: slug,
        },
        _status: {
          equals: 'published',
        },
      },
      limit: 1,
      depth: 2,
    })
    page = (result.docs[0] as unknown as Record<string, unknown> | undefined) ?? null
  } catch {
    notFound()
  }
  if (!page) notFound()

  // The CMS [slug] route doesn't go through the (auth) layout, so subdomain
  // access rules are enforced here:
  // - login-form pages: an authenticated visitor is sent to the app, an
  //   anonymous one to the apex login (redirectAuthenticatedUser).
  // - any other marketing page: anonymous traffic is bounced to the apex —
  //   tenant subdomains are for logged-in users only (requireAuthOnSubdomain).
  const blocks =
    (page.blocks as {
      blockType: string
      id?: string
      [key: string]: unknown
    }[]) ?? []
  const incomingHeaders = await headers()
  const host = incomingHeaders.get('x-forwarded-host') || incomingHeaders.get('host') || ''
  const protocol = (() => {
    const p = incomingHeaders.get('x-forwarded-proto')
    return p ? `${p}:` : 'http:'
  })()
  const tenant = extractTenantFromHostname(host)
  if (blocks.some((b) => b.blockType === 'login-form')) {
    const { callbackUrl } = await searchParams
    await redirectAuthenticatedUser({
      host,
      protocol,
      tenant,
      callbackPath: safeCallbackPath(callbackUrl?.toString()),
    })
  } else {
    await requireAuthOnSubdomain({
      host,
      protocol,
      tenant,
    })
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--pz-page-bg)]">
      <SiteNavbar />
      {/* biome-ignore lint/correctness/useUniqueElementIds: skip-link target */}
      <main id="main" className="flex flex-1 flex-col">
        <BlocksRenderer blocks={blocks} />
      </main>
      <SiteFooter showCta={false} />
    </div>
  )
}
