import { ActiveFilters } from "@/app/(store)/_components/active-filters"
import { FilterSidebar } from "@/app/(store)/_components/filter-sidebar"
import { Pagination } from "@/app/(store)/_components/pagination"
import { SortDropdown } from "@/app/(store)/_components/sort-dropdown"
import { CatalogPageLayout } from "@/app/(store)/_components/catalog-page-layout"
import { ShopHero } from "@/app/(store)/_components/shop-hero"
import { getAvailableFilters, searchOffers } from "@data/search"
import { parseCatalogParams } from "@data/filters"
import type { AvailableFilters } from "@data/filters"
import type { SearchPageProps } from "@app-types/ui/navigation"
import type { Metadata } from "next"
import type { PublicConditionGrade } from "@app-types/supazod"

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const search = await searchParams
  const query = (Array.isArray(search.q) ? search.q[0] : search.q) ?? ""

  return {
    title: query ? `Search: ${query} | Pedie` : "Search | Pedie",
  }
}

function mapAvailableFilters(availableFilters: AvailableFilters) {
  return {
    category: Object.entries(availableFilters.categories).map(
      ([slug, cat]) => ({
        slug,
        name: cat.name,
        image: cat.image,
        id: "",
        parent_id: null,
        description: "",
        is_active: true,
        sort_order: 0,
        created_at: "",
        updated_at: "",
      }),
    ),
    brand: Object.entries(availableFilters.brands).map(([slug, b]) => ({
      slug,
      name: b.name,
      id: "",
      is_active: true,
      logo: "",
      created_at: "",
      sort_order: 0,
      updated_at: "",
      website: "",
    })),
    condition: Object.keys(
      availableFilters.conditions,
    ) as PublicConditionGrade[],
    storage: Object.keys(availableFilters.storages),
    color_family: Object.keys(availableFilters.colors).map(color => ({
      name: color,
      hex_code: "#000000",
    })),
    priceRange: {
      min: availableFilters.price_range.min,
      max: availableFilters.price_range.max,
    },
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
    searchOffers(query, filters, sort, pagination),
  ])

  // 3.5 MAP BACKEND FACETS TO FRONTEND FILTER SHAPES
  const uiFilters = mapAvailableFilters(availableFilters)

  // 4. RENDER
  return (
    <div className='w-full pedie-container'>
      {/* Universal Hero handles the "Search results for X" state automatically */}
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
          sortDropdown={
            <SortDropdown currentSort={sort} category_slug={null} />
          }
          pagination={
            <Pagination
              currentPage={paginatedResult.page}
              totalPages={paginatedResult.totalPages}
              category_slug={null}
            />
          }
        />
      </div>
    </div>
  )
}
