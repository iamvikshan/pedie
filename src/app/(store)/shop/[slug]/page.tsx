import { ActiveFilters } from '@components/catalog/activeFilters'
import Script from 'next/script'
import { FilterSidebar } from '@components/catalog/filterSidebar'
import { Pagination } from '@components/catalog/pagination'
import { SortDropdown } from '@components/catalog/sortDropdown'
import { Breadcrumbs } from '@components/ui/breadcrumbs'
import { getCategoryBySlug, getCategoryBreadcrumb } from '@data/categories'
import { getAvailableFilters, getFilteredListings } from '@data/listings'
import {
  breadcrumbJsonLd,
  collectionJsonLd,
  safeJsonLd,
} from '@lib/seo/structuredData'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SITE_URL } from '@/config'
import type { CollectionPageProps } from '@app-types/ui/navigation'
import { CatalogPageLayout } from '@components/catalog/catalogPageLayout'
import { ShopHero } from '@components/catalog/shopHero'
import { parseCatalogParams } from '@lib/format/filters'

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params
  const category = await getCategoryBySlug(slug)

  if (!category) return { title: 'Category Not Found | Pedie' }

  return {
    title: category.name,
    description:
      category.description ||
      `Browse our collection of ${category.name.toLowerCase()} at Pedie.`,
    openGraph: {
      title: `${category.name} | Pedie Tech`,
      description:
        category.description ||
        `Browse our collection of ${category.name.toLowerCase()} at Pedie.`,
      images: category.image ? [category.image] : undefined,
    },
  }
}

export default async function CollectionPage({
  params,
  searchParams,
}: CollectionPageProps) {
  const { slug } = await params
  const resolvedSearchParams = await searchParams

  // 1. VALIDATE CATEGORY
  const category = await getCategoryBySlug(slug)
  if (!category) return notFound()

  // 2. PARSE THE UNIFIED ENGINE
  const { filters, sort, pagination } = parseCatalogParams(resolvedSearchParams)

  // 3. FETCH
  const [availableFilters, paginatedResult, breadcrumbTrail] =
    await Promise.all([
      getAvailableFilters(slug),
      getFilteredListings(slug, filters, sort, pagination),
      getCategoryBreadcrumb(slug),
    ])

  // 4. RENDER
  return (
    <>
      <Script
        id={`collection-jsonld-${category.id}`}
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(collectionJsonLd(category, paginatedResult.total)),
        }}
      />
      <Script
        id={`breadcrumb-jsonld-${category.id}`}
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(
            breadcrumbJsonLd([
              { name: 'Shop', url: `${SITE_URL}/shop` },
              ...breadcrumbTrail.map(seg => ({
                name: seg.name,
                url: `${SITE_URL}/shop/${seg.slug}`,
              })),
            ])
          ),
        }}
      />

      <div className='w-full pedie-container'>
        <Breadcrumbs
          segments={[
            { name: 'Shop', href: '/shop' },
            ...breadcrumbTrail.map(seg => ({
              name: seg.name,
              href: `/shop/${seg.slug}`,
            })),
          ]}
        />

        {/* Pass the specific category to the universal hero */}
        <ShopHero category={category} />

        <div className='mt-10'>
          <CatalogPageLayout
            categorySlug={slug}
            currentFilters={filters}
            currentSort={sort}
            initialListings={paginatedResult.data}
            resultsCount={paginatedResult.total}
            sidebar={
              <FilterSidebar
                availableFilters={availableFilters}
                currentFilters={filters}
                categorySlug={slug}
              />
            }
            activeFilters={
              <ActiveFilters
                availableFilters={availableFilters}
                currentFilters={filters}
                categorySlug={slug}
              />
            }
            sortDropdown={
              <SortDropdown currentSort={sort} categorySlug={slug} />
            }
            pagination={
              <Pagination
                currentPage={paginatedResult.page}
                totalPages={paginatedResult.totalPages}
                categorySlug={slug}
              />
            }
          />
        </div>
      </div>
    </>
  )
}
