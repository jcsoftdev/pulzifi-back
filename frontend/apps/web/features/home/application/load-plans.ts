import { getPayloadClient } from '@/lib/payload'
import { type CmsPlanDoc, type HomePlan, planFromCmsDoc, sortPlans } from '../domain/pricing'

/**
 * Reads the pricing plans from the CMS. Prices are filled in by the `plans`
 * collection's afterRead hook from public.plans (Stripe amounts). Returns an
 * empty list when the CMS is unavailable, so the home still renders.
 */
export async function loadHomePlans(): Promise<HomePlan[]> {
  try {
    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'plans',
      depth: 0,
      limit: 20,
      sort: 'createdAt',
    })
    return sortPlans((docs as CmsPlanDoc[]).map(planFromCmsDoc))
  } catch {
    return []
  }
}
