import { ActiveFilters } from "@/app/(store)/_components/active-filters"
import { FilterSidebar } from "@/app/(store)/_components/filter-sidebar"
import { Pagination } from "@/app/(store)/_components/pagination"
import { SortDropdown } from "@/app/(store)/_components/sort-dropdown"
import { CatalogPageLayout } from "@/app/(store)/_components/catalog-page-layout"
import { ShopHero } from "@/app/(store)/_components/shop-hero"
import { getAvailableFilters, searchProducts } from "@data/search"
import { mapAvailableFilters, parseCatalogParams } from "@data/filters"
import type { SearchPageProps } from "@app-types/ui/navigation"
import type { Metadata } from "next"

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const search = await searchParams
  const query = (Array.isArray(search.q) ? search.q[0] : search.q) ?? ""

  return {
    title: query ? `Search: ${query} | Pedie` : "Search | Pedie",
  }
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const resolvedSearchParams = await searchParams
  const query =
    (Array.isArray(resolvedSearchParams.q)
      ? resolvedSearchParams.q[0]
      : resolvedSearchParams.q) ?? ""

  // 1. EARLY RETURN: Empty State (No query provided)
  if (!query) {
    return (
      <div className='w-full pedie-container py-16'>
        <div className='flex flex-col items-center justify-center text-center'>
          <svg
            className='w-20 h-20 text-muted-foreground mb-6'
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
          <h1 className='text-2xl font-bold text-foreground mb-2'>
            Search for refurbished devices
          </h1>
          <p className='text-muted-foreground max-w-md'>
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
    getAvailableFilters({ query }),
    searchProducts(query, filters, sort, pagination),
  ])

  // 4. MAP BACKEND FACETS TO FRONTEND FILTER SHAPES
  const uiFilters = mapAvailableFilters(availableFilters)

  // 5. RENDER
  return (
    <div className='w-full pedie-container'>
      <ShopHero searchQuery={query} />

      <div className='mt-10'>
        <CatalogPageLayout
          currentFilters={filters}
          currentSort={sort}
          initialOffers={paginatedResult.data}
          resultsCount={paginatedResult.total}
          sidebar={
            <FilterSidebar
              availableFilters={uiFilters}
              currentFilters={filters}
            />
          }
          activeFilters={
            <ActiveFilters
              availableFilters={uiFilters}
              currentFilters={filters}
            />
          }
          sortDropdown={<SortDropdown currentSort={sort} />}
          pagination={
            <Pagination
              currentPage={paginatedResult.page}
              totalPages={paginatedResult.totalPages}
            />
          }
        />
      </div>
    </div>
  )
}
