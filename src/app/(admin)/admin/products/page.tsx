import { ProductsGridClient } from './productsGridClient'
import { getAdminProducts, getAdminCategories } from '@data/admin'
import { getBrands } from '@lib/data/brands'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'

import type { AdminProductFilters } from '@app-types/ui/admin'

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

  const filters: AdminProductFilters = {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(categoryId ? { categoryId } : {}),
  }

  const [result, brands, categoriesRaw] = await Promise.all([
    getAdminProducts(filters),
    getBrands(),
    getAdminCategories(),
  ])

  const data = result?.data ?? []
  const currentPage = result?.page ?? 1
  const totalPages = result?.totalPages ?? 1

  const categories = categoriesRaw.map(c => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
  }))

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
        brands={brands}
        categories={categories}
      />
    </div>
  )
}
