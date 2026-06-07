import { DataTableShell } from '@components/admin/dataTableShell'
import {
  getAdminListings,
  getProductsForSourcing,
  type SourcingProduct,
} from '@data/admin/inventory'
import type { ColumnDef } from '@tanstack/react-table'
import { ListingsViewController } from '@components/admin/listingsViewController'
import { activeColumns, triageColumns } from './columns'

import { PimTrigger } from '@components/admin/pim/pimTrigger'
import { SourcingTrigger } from '@components/admin/pim/sourcingTrigger'

export default async function AdminListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const page = Number(params.page) || 1
  const limit = Number(params.limit) || 10
  const search = typeof params.search === 'string' ? params.search : undefined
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

  let sourcingProducts: SourcingProduct[] = []
  try {
    sourcingProducts = await getProductsForSourcing()
  } catch (err) {
    console.error('Failed to load sourcing products:', err)
  }

  const selectedColumns = view === 'triage' ? triageColumns : activeColumns

  return (
    <div className='pedie-container space-y-6 py-8'>
      <div className='flex items-center justify-between'>
        <div className='flex items-center gap-6'>
          <h2 className='font-heading text-2xl font-semibold text-ink'>
            Listings
          </h2>
          <ListingsViewController currentView={view} />
        </div>

        <div className='flex items-center gap-3'>
          <PimTrigger />
          <SourcingTrigger products={sourcingProducts} />
        </div>
      </div>

      <div className='glass rounded-3xl p-2'>
        <DataTableShell
          columns={
            selectedColumns as ColumnDef<Record<string, unknown>, unknown>[]
          }
          data={result.data}
          currentPage={result.page}
          totalPages={result.totalPages}
          perPage={limit}
          searchPlaceholder={`Search ${view} listings...`}
          searchValue={search ?? ''}
        />
      </div>
    </div>
  )
}
