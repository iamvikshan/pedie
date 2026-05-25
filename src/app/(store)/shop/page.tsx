import { ActiveFilters } from '@components/catalog/activeFilters'
import { FilterSidebar } from '@components/catalog/filterSidebar'
import { Pagination } from '@components/catalog/pagination'
import { SortDropdown } from '@components/catalog/sortDropdown'
import { Breadcrumbs } from '@components/ui/breadcrumbs'
import { getAvailableFilters, getFilteredListings } from '@data/listings'
import type { Metadata } from 'next'
import type { ShopPageProps } from '@app-types/ui/navigation'
import { CatalogPageLayout } from '@components/catalog/catalogPageLayout'
import { ShopHero } from '@components/catalog/shopHero'
import { parseCatalogParams } from '@lib/format/filters'

export const metadata: Metadata = {
  title: 'Shop All Products | Pedie',
  description:
    'Browse all refurbished electronics at Pedie — phones, laptops, tablets and more with warranty.',
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const resolvedSearchParams = await searchParams

  // 1. PARSE: 40 lines reduced to 1.
  const { filters, sort, pagination } = parseCatalogParams(resolvedSearchParams)

  // 2. FETCH
  const [availableFilters, paginatedResult] = await Promise.all([
    getAvailableFilters(null),
    getFilteredListings(null, filters, sort, pagination),
  ])

  // 3. RENDER
  return (
    <div className='w-full pedie-container'>
      <Breadcrumbs segments={[]} />

      {/* Hero updated to new Pedie 2.1 standard (auto-detects fallback state) */}
      <ShopHero category={null} />

      <div className='mt-10'>
        <CatalogPageLayout
          categorySlug={null}
          currentFilters={filters}
          currentSort={sort}
          initialListings={paginatedResult.data}
          resultsCount={paginatedResult.total}
          sidebar={
            <FilterSidebar
              availableFilters={availableFilters}
              currentFilters={filters}
              categorySlug={null}
            />
          }
          activeFilters={
            <ActiveFilters
              availableFilters={availableFilters}
              currentFilters={filters}
              categorySlug={null}
            />
          }
          sortDropdown={<SortDropdown currentSort={sort} categorySlug={null} />}
          pagination={
            <Pagination
              currentPage={paginatedResult.page}
              totalPages={paginatedResult.totalPages}
              categorySlug={null}
            />
          }
        />
      </div>
    </div>
  )
}
