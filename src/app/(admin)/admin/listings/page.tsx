import { DataTableShell } from '@components/admin/dataTableShell'
import { getAdminListings } from '@data/admin'
import type { ColumnDef } from '@tanstack/react-table'
import { Button } from '@components/ui/button'
import { listingColumns } from './columns'

export default async function AdminListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const page = Number(params.page) || 1
  const limit = Number(params.limit) || 10
  const search = typeof params.search === 'string' ? params.search : undefined
  const status = typeof params.status === 'string' ? params.status : undefined
  const condition =
    typeof params.condition === 'string' ? params.condition : undefined

  const result = await getAdminListings({
    page,
    limit,
    search,
    status,
    condition,
  })

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between'>
        <h2 className='text-xl font-semibold text-ink'>Listings</h2>
        <Button href='/admin/listings/new' variant='primary'>
          + New Listing
        </Button>
      </div>
      <DataTableShell
        columns={
          listingColumns as ColumnDef<Record<string, unknown>, unknown>[]
        }
        data={result.data}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchPlaceholder='Search listings...'
        searchValue={search ?? ''}
      />
    </div>
  )
}
