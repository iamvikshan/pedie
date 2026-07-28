import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import { ActiveFilters } from "@/app/(store)/_components/active-filters"
import { FilterSidebar } from "@/app/(store)/_components/filter-sidebar"
import { Pagination } from "@/app/(store)/_components/pagination"
import { SortDropdown } from "@/app/(store)/_components/sort-dropdown"
import { CatalogPageLayout } from "@/app/(store)/_components/catalog-page-layout"
import { getAvailableFilters, searchProducts } from "@data/search"
import {
  mapAvailableFilters,
  parseCatalogParams,
  preserveSearchParams,
} from "@data/filters"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Shop All Products | Pedie",
  description:
    "Browse all refurbished electronics at Pedie — phones, laptops, tablets and more with warranty.",
}

type ShopPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

const EMPTY_SEGMENTS: { name: string; href: string }[] = []

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const resolvedSearchParams = await searchParams

  // 1. PARSE THE UNIFIED ENGINE
  const { filters, sort, pagination } = parseCatalogParams(resolvedSearchParams)

  // 2. FETCH DATA & FACETS
  const [availableFilters, paginatedResult] = await Promise.all([
    getAvailableFilters(),
    searchProducts(undefined, filters, sort, pagination),
  ])

  // 3. MAP BACKEND FACETS TO FRONTEND FILTER SHAPES
  const uiFilters = mapAvailableFilters(availableFilters)

  if (
    pagination.page > paginatedResult.totalPages &&
    paginatedResult.totalPages > 0
  ) {
    const qs = preserveSearchParams(resolvedSearchParams, {
      page: paginatedResult.totalPages,
    })
    redirect(`/shop?${qs}`)
  }

  return (
    <div className='w-full pedie-container py-8'>
      <Breadcrumbs segments={EMPTY_SEGMENTS} />

      <div className='mb-8 mt-4'>
        <h1 className='text-3xl md:text-4xl font-bold text-foreground mb-2'>
          Shop All
        </h1>
        <p className='text-muted-foreground'>
          Browse our collection of pristine refurbished electronics.
        </p>
      </div>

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
  )
}
