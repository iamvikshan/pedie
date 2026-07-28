import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import { CatalogGrid } from "@/app/(store)/_components/catalog-grid"
import { Pagination } from "@/app/(store)/_components/pagination"
import { getCategoryBySlug, getCategoryBreadcrumb } from "@data/categories"
import { getStorefrontProducts } from "@data/offers"
import { getCategorySeoJsonLd } from "@data/seo"
import { getSeoHtml } from "@lib/seo/structuredData"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

type CategoryPageProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const category = await getCategoryBySlug(slug)

  if (!category) return { title: "Category Not Found | Pedie" }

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

function buildSegments(trail: { name: string; slug: string }[]) {
  return [
    { name: "Shop", href: "/shop" },
    ...trail.map(seg => ({
      name: seg.name,
      href: `/shop/${seg.slug}`,
    })),
  ]
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const { slug } = await params
  const resolvedSearchParams = await searchParams

  const category = await getCategoryBySlug(slug)
  if (!category) return notFound()

  const pageParam =
    typeof resolvedSearchParams.page === "string"
      ? parseInt(resolvedSearchParams.page, 10)
      : 1
  const page = isNaN(pageParam) || pageParam < 1 ? 1 : pageParam
  const limit = 24

  const [productsResult, breadcrumbTrail, seoJsonLd] = await Promise.all([
    getStorefrontProducts({ category_slug: slug, page, limit }),
    getCategoryBreadcrumb(slug),
    getCategorySeoJsonLd(slug),
  ])

  const { data: rows, count: totalCount } = productsResult
  const totalPages = Math.ceil(totalCount / limit)

  const segments = buildSegments(breadcrumbTrail)

  const seoHtml = getSeoHtml(seoJsonLd)

  return (
    <div className='w-full pedie-container py-8'>
      {seoHtml && (
        <script type='application/ld+json' dangerouslySetInnerHTML={seoHtml} />
      )}

      <Breadcrumbs segments={segments} />

      <div className='mb-8 mt-4'>
        <h1 className='text-3xl md:text-4xl font-bold text-foreground mb-2'>
          {category.name}
        </h1>
        {category.description && (
          <p className='text-muted-foreground'>{category.description}</p>
        )}
      </div>

      <CatalogGrid rows={rows} />

      <Pagination currentPage={page} totalPages={totalPages} />
    </div>
  )
}
