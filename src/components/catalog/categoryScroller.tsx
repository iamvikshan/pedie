import { getProductFamiliesByCategory } from '@data/products'
import { CatalogCarousel } from '@/components/catalog/catalogCarousel'

interface CategoryScrollerProps {
  categorySlug: string
}

export async function CategoryScroller({
  categorySlug,
}: CategoryScrollerProps) {
  const families = await getProductFamiliesByCategory(categorySlug, 8)

  if (!families || families.length === 0) {
    return (
      <div className='flex h-64 w-full items-center justify-center rounded-3xl border border-dashed border-border bg-surface-variant/30 mt-4'>
        <p className='text-sm font-bold text-ink-muted'>
          No items found in this category.
        </p>
      </div>
    )
  }

  return <CatalogCarousel items={families} />
}
