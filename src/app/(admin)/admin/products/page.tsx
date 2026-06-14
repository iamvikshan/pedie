import { ProductsGridClient } from './productsGridClient'
import { getAdminProducts } from '@data/admin'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'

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
      <AdminPageHeader
        title='Products'
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Products' },
        ]}
      />
      <ProductsGridClient
        data={data}
        currentPage={currentPage}
        totalPages={totalPages}
        perPage={limit}
        searchValue={search ?? ''}
      />
    </div>
  )
}
