import { ActiveFilters } from "@/app/(store)/_components/active-filters"
import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import { CatalogPageLayout } from "@/app/(store)/_components/catalog-page-layout"
import { FilterSidebar } from "@/app/(store)/_components/filter-sidebar"
import { Pagination } from "@/app/(store)/_components/pagination"
import { SortDropdown } from "@/app/(store)/_components/sort-dropdown"
import { getStorefrontCollectionBySlug } from "@data/collections"
import {
  mapAvailableFilters,
  parseCatalogParams,
  preserveSearchParams,
} from "@data/filters"
import { getAvailableFilters, searchProducts } from "@data/search"
import { getCollectionSeoJsonLd } from "@data/seo"
import { getSeoHtml } from "@lib/seo/structuredData"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

// No generateStaticParams: like the category route, collection pages render
// dynamically (they read the session cookie via searchProducts). Collection
// slugs are still enumerated for crawlers in sitemap.ts via the static client.
type CollectionPageProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

function createBreadcrumbSegments(title: string, slug: string) {
  return [
    { name: "Shop", href: "/shop" },
    { name: title, href: `/shop/collection/${slug}` },
  ]
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const collection = await getStorefrontCollectionBySlug(slug)

  if (!collection) return { title: "Collection Not Found | Pedie" }

  // A view cannot promise non-null, because Postgres cannot prove it through
  // one — every column of vw_storefront_collections is typed nullable. The slug
  // is the honest fallback: it is what the URL already says.
  const title = collection.title ?? collection.slug ?? "Collection"

  const description = collection.description?.trim()
    ? collection.description
    : `Curated ${title.toLowerCase()} at Pedie — refurbished electronics with warranty.`
  const canonical = `/shop/collection/${collection.slug}`

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} | Pedie`,
      description,
      url: canonical,
    },
  }
}

export default async function CollectionPage({
  params,
  searchParams,
}: CollectionPageProps) {
  const { slug } = await params
  const resolvedSearchParams = await searchParams

  const collection = await getStorefrontCollectionBySlug(slug)
  if (!collection) return notFound()

  const { filters, sort, pagination } = parseCatalogParams(resolvedSearchParams)
  const filtersWithCollection = { ...filters, collection_slug: slug }

  const [availableFilters, paginatedResult, seoJsonLd] = await Promise.all([
    getAvailableFilters({ collection_slug: slug }),
    searchProducts(undefined, filtersWithCollection, sort, pagination),
    getCollectionSeoJsonLd(slug),
  ])

  if (
    pagination.page > paginatedResult.totalPages &&
    paginatedResult.totalPages > 0
  ) {
    const qs = preserveSearchParams(resolvedSearchParams, {
      page: paginatedResult.totalPages,
    })
    redirect(`/shop/collection/${slug}?${qs}`)
  }

  const uiFilters = mapAvailableFilters(availableFilters)
  const seoHtml = getSeoHtml(seoJsonLd)

  return (
    <div className='w-full pedie-container py-8'>
      {seoHtml && (
        <script type='application/ld+json' dangerouslySetInnerHTML={seoHtml} />
      )}

      <Breadcrumbs
        segments={createBreadcrumbSegments(
          collection.title ?? collection.slug ?? "Collection",
          collection.slug ?? slug,
        )}
      />

      <div className='mb-8 mt-4'>
        <h1 className='text-3xl md:text-4xl font-bold text-foreground mb-2'>
          {collection.title ?? collection.slug ?? "Collection"}
        </h1>
        {collection.description && (
          <p className='text-muted-foreground'>{collection.description}</p>
        )}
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
