import { getAdminListings } from '@data/admin/inventory'
import { ListingsGridClient } from './listingsGridClient'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'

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

  const result = await getAdminListings({
    page,
    limit,
    search,
    status,
    condition,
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
      />
    </div>
  )
}
