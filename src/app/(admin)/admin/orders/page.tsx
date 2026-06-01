import { DataTableShell } from '@components/admin/dataTableShell'
import { getAdminOrders } from '@data/admin'
import type { ColumnDef } from '@tanstack/react-table'
import { orderColumns } from './columns'

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const page = Math.max(1, Math.floor(Number(params.page) || 1))
  const limit = Math.max(
    1,
    Math.min(100, Math.floor(Number(params.limit) || 10))
  )
  const status = typeof params.status === 'string' ? params.status : undefined
  const search = typeof params.search === 'string' ? params.search : undefined

  const result = await getAdminOrders({ status, search, page, limit })

  const filterConfig = [
    {
      key: 'status',
      label: 'Filter Status',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Confirmed', value: 'confirmed' },
        { label: 'Processing', value: 'processing' },
        { label: 'Shipped', value: 'shipped' },
        { label: 'Delivered', value: 'delivered' },
        { label: 'Cancelled', value: 'cancelled' },
      ],
    },
  ]

  const activeFilters = {
    status: status ?? '',
  }

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between'>
        <h2 className='text-xl font-semibold text-ink'>Orders</h2>
      </div>
      <DataTableShell
        columns={orderColumns as ColumnDef<Record<string, unknown>, unknown>[]}
        data={result.data}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchPlaceholder='Search orders...'
        searchValue={search ?? ''}
        filters={filterConfig}
        filterValues={activeFilters}
      />
    </div>
  )
}
