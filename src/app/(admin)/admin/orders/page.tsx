import { getAdminOrders } from '@data/admin'
import { OrdersGridClient } from './ordersGridClient'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'

import type { AdminOrderFilters } from '@app-types/ui/admin'
import type { Database } from '@app-types/database'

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

  const filters: AdminOrderFilters = {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(status
      ? { status: status as Database['public']['Enums']['order_status'] }
      : {}),
  }

  const result = await getAdminOrders(filters)

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Orders'
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Orders' }]}
      />
      <OrdersGridClient
        data={result.data}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchValue={search ?? ''}
        statusValue={status ?? ''}
      />
    </div>
  )
}
