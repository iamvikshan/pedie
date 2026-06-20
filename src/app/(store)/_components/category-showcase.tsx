import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import { getCategoryBySlug } from "@data/categories"
import { getProductFamiliesByCategory } from "@data/products"
import { Section } from "@/app/(store)/_components/section"

type CategoryShowcaseProps = {
  categorySlug: string
  title: string
}

export async function CategoryShowcase({
  categorySlug,
  title,
}: CategoryShowcaseProps) {
  const [category, families] = await Promise.all([
    getCategoryBySlug(categorySlug),
    getProductFamiliesByCategory(categorySlug, 8),
  ])

  if (!category || !families || families.length === 0) return null

  return (
    <Section
      title={title}
      actionLink={`/shop/${category.slug}`}
      actionLabel='Explore'
    >
      <CatalogCarousel items={families} />
    </Section>
  )
}
