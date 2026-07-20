import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import { ActiveFilters } from "@/app/(store)/_components/active-filters"
import { FilterSidebar } from "@/app/(store)/_components/filter-sidebar"
import { Pagination } from "@/app/(store)/_components/pagination"
import { SortDropdown } from "@/app/(store)/_components/sort-dropdown"
import { CatalogPageLayout } from "@/app/(store)/_components/catalog-page-layout"
import { getAvailableFilters, searchProducts } from "@data/search"
import { parseCatalogParams } from "@data/filters"
import type { AvailableFilters } from "@data/filters"
import type { Metadata } from "next"
import type { PublicConditionGrade } from "@schemas/supazod"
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
        show_in_nav: false,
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
    redirect(`/shop?page=${paginatedResult.totalPages}`)
  }

  return (
    <div className='w-full pedie-container py-8'>
      <Breadcrumbs segments={EMPTY_SEGMENTS} />

      <div className='mb-8 mt-4'>
        <h1 className='text-3xl md:text-4xl font-bold text-ink mb-2'>
          Shop All
        </h1>
        <p className='text-ink-muted'>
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
