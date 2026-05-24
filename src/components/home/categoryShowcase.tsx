import { CatalogCarousel } from '@/components/catalog/catalogCarousel'
import { getCategoryBySlug } from '@data/categories'
import { getProductFamiliesByCategory } from '@data/products'
import { Section } from '@components/ui/section'

interface CategoryShowcaseProps {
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
      actionLink={`/collections/${category.slug}`}
      actionLabel='Explore'
    >
      <CatalogCarousel items={families} />
    </Section>
  )
}
