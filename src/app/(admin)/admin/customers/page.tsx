import { getAdminCustomers } from '@data/admin'
import { CustomersGridClient } from './customersGridClient'
import type { CustomerRow } from '@app-types/ui/admin'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const page = Math.max(1, Math.floor(Number(params.page) || 1))
  const limit = Math.max(
    1,
    Math.min(100, Math.floor(Number(params.limit) || 20))
  )
  const search = typeof params.search === 'string' ? params.search : undefined
  const role = typeof params.role === 'string' ? params.role : undefined

  const result = await getAdminCustomers({ search, role, page, limit })

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Customers'
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Customers' },
        ]}
      />
      <CustomersGridClient
        data={result.data as CustomerRow[]}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchValue={search ?? ''}
      />
    </div>
  )
}
