import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import { getCategoryBySlug } from "@data/categories"
import { getStorefrontProducts } from "@data/offers"
import { Section } from "@/app/(store)/_components/section"

import type { PublicCategoriesRow } from "@schemas/supazod"

type CategoryShowcaseProps = {
  category_slug: PublicCategoriesRow["slug"]
  title: string
}

export async function CategoryShowcase({
  category_slug,
  title,
}: CategoryShowcaseProps) {
  const [category, result] = await Promise.all([
    getCategoryBySlug(category_slug),
    getStorefrontProducts({ category_slug, limit: 8 }),
  ])

  const rows = result.data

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
