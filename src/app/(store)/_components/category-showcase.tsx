import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import { getCategoryBySlug } from "@data/categories"
import { getStorefrontOffers } from "@data/offers"
import { Section } from "@/app/(store)/_components/section"

type CategoryShowcaseProps = {
  categorySlug: string
  title: string
}

export async function CategoryShowcase({
  categorySlug,
  title,
}: CategoryShowcaseProps) {
  const [category, rows] = await Promise.all([
    getCategoryBySlug(categorySlug),
    getStorefrontOffers({ categorySlug, limit: 8 }),
  ])

  if (!category || rows.length === 0) return null

  return (
    <Section
      title={title}
      actionLink={`/shop/${category.slug}`}
      actionLabel='Explore'
    >
      <CatalogCarousel rows={rows} />
    </Section>
  )
}
