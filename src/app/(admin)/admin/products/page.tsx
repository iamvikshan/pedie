import { DataTableShell } from '@components/admin/dataTableShell'
import { getAdminProducts } from '@data/admin'
import type { ColumnDef } from '@tanstack/react-table'
import { Button } from '@components/ui/button'
import { productColumns } from './columns'

import { PimTrigger } from '@components/admin/pim/pimTrigger'

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 10))
  const search = typeof params.search === 'string' ? params.search : undefined
  const categoryId =
    typeof params.categoryId === 'string' ? params.categoryId : undefined

  const result = await getAdminProducts({ page, limit, search, categoryId })
  const data = result?.data ?? []
  const currentPage = result?.page ?? 1
  const totalPages = result?.totalPages ?? 1

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between'>
        <h2 className='text-xl font-semibold text-ink'>Products</h2>
        <div className='flex items-center gap-3'>
          <PimTrigger />
          <Button href='/admin/products/new' variant='primary'>
            + New Product
          </Button>
        </div>
      </div>
      <DataTableShell
        columns={
          productColumns as ColumnDef<Record<string, unknown>, unknown>[]
        }
        data={data}
        currentPage={currentPage}
        totalPages={totalPages}
        perPage={limit}
        searchPlaceholder='Search products...'
        searchValue={search ?? ''}
      />
    </div>
  )
}
