import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import { CatalogGrid } from "@/app/(store)/_components/catalog-grid"
import { getCategoryBySlug, getCategoryBreadcrumb } from "@data/categories"
import { getStorefrontOffers } from "@data/offers"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

type CollectionPageProps = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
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

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { slug } = await params

  const category = await getCategoryBySlug(slug)
  if (!category) return notFound()

  const [rows, breadcrumbTrail] = await Promise.all([
    getStorefrontOffers({ categorySlug: slug }),
    getCategoryBreadcrumb(slug),
  ])

  return (
    <div className='w-full pedie-container py-8'>
      <Breadcrumbs
        segments={[
          { name: "Shop", href: "/shop" },
          ...breadcrumbTrail.map(seg => ({
            name: seg.name,
            href: `/shop/${seg.slug}`,
          })),
        ]}
      />

      <div className='mb-8 mt-4'>
        <h1 className='text-3xl md:text-4xl font-bold text-ink mb-2'>
          {category.name}
        </h1>
        {category.description && (
          <p className='text-ink-muted'>{category.description}</p>
        )}
      </div>

      <CatalogGrid rows={rows} />
    </div>
  )
}
