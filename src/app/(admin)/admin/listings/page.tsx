import { getAdminListings } from '@data/admin/inventory'
import { ListingsGridClient } from './listingsGridClient'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'
import { createAdminClient } from '@lib/supabase/admin'

import type { AdminListingFilters } from '@app-types/ui/admin'
import type { Database } from '@app-types/database'

export default async function AdminListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const page = Number(params.page) || 1
  const limit = Number(params.limit) || 10
  const search = typeof params.search === 'string' ? params.search : ''
  const view = typeof params.view === 'string' ? params.view : 'active'
  const condition =
    typeof params.condition === 'string' ? params.condition : undefined

  let status: string | undefined = undefined
  if (view === 'triage') status = 'draft'
  else if (view === 'active') status = 'active'
  else if (view === 'archived') status = 'archived'

  const filters: AdminListingFilters = {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(status
      ? { status: status as Database['public']['Enums']['listing_status'] }
      : {}),
    ...(condition
      ? {
          condition:
            condition as Database['public']['Enums']['condition_grade'],
        }
      : {}),
  }

  const supabase = createAdminClient()
  const [result, productsResult] = await Promise.all([
    getAdminListings(filters),
    supabase
      .from('products')
      .select('id, name, brand_id, slug, brand:brands(slug)')
      .order('name'),
  ])

  const products = (productsResult.data ?? []).map(p => {
    const brandData = p.brand as unknown as
      | { slug: string }
      | { slug: string }[]
      | null
    const brandSlug =
      (Array.isArray(brandData) ? brandData[0]?.slug : brandData?.slug) || ''
    return {
      id: p.id,
      name: p.name,
      brand_id: p.brand_id,
      product_slug: p.slug,
      brand_slug: brandSlug,
    }
  })

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Listings'
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Listings' },
        ]}
      />
      <ListingsGridClient
        data={result.data}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchValue={search}
        currentView={view}
        products={products}
      />
    </div>
  )
}
