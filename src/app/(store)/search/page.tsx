import { ActiveFilters } from '@components/catalog/activeFilters'
import { FilterSidebar } from '@components/catalog/filterSidebar'
import { Pagination } from '@components/catalog/pagination'
import { SortDropdown } from '@components/catalog/sortDropdown'
import { CatalogPageLayout } from '@components/catalog/catalogPageLayout'
import { ShopHero } from '@components/catalog/shopHero'
import { getAvailableFilters, searchListings } from '@data/search'
import { parseCatalogParams } from '@lib/format/filters'
import type { SearchPageProps } from '@app-types/ui/navigation'
import type { Metadata } from 'next'

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const search = await searchParams
  const query = (Array.isArray(search.q) ? search.q[0] : search.q) || ''

  return {
    title: query ? `Search: ${query} | Pedie` : 'Search | Pedie',
  }
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const resolvedSearchParams = await searchParams
  const query =
    (Array.isArray(resolvedSearchParams.q)
      ? resolvedSearchParams.q[0]
      : resolvedSearchParams.q) || ''

  // 1. EARLY RETURN: Empty State (No query provided)
  if (!query) {
    return (
      <div className='w-full pedie-container py-16'>
        <div className='flex flex-col items-center justify-center text-center'>
          <svg
            className='w-20 h-20 text-ink-muted mb-6'
            fill='none'
            stroke='currentColor'
            viewBox='0 0 24 24'
          >
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={1.5}
              d='M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'
            />
          </svg>
          <h1 className='text-2xl font-bold text-ink mb-2'>
            Search for refurbished devices
          </h1>
          <p className='text-ink-muted max-w-md'>
            Find the best deals on quality refurbished phones, tablets, and
            more.
          </p>
        </div>
      </div>
    )
  }

  // 2. PARSE THE UNIFIED ENGINE
  const { filters, sort, pagination } = parseCatalogParams(resolvedSearchParams)

  // 3. FETCH
  const [availableFilters, paginatedResult] = await Promise.all([
    getAvailableFilters(query),
    searchListings(query, filters, sort, pagination),
  ])

  // 4. RENDER
  return (
    <div className='w-full pedie-container'>
      {/* Universal Hero handles the "Search results for X" state automatically */}
      <ShopHero searchQuery={query} />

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
