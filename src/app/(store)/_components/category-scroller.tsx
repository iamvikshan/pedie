import { getStorefrontProducts } from "@data/offers"
import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import type { PublicCategoriesRow } from "@schemas/supazod"

type CategoryScrollerProps = {
  category_slug: PublicCategoriesRow["slug"]
}

export async function CategoryScroller({
  category_slug,
}: CategoryScrollerProps) {
  const result = await getStorefrontProducts({ category_slug, limit: 8 })
  const rows = result.data

  if (rows.length === 0) {
    return (
      <div className='flex h-64 w-full items-center justify-center rounded-3xl border border-dashed border-border bg-surface-variant/30 mt-4'>
        <p className='text-sm font-bold text-ink-muted'>
          No items found in this category.
        </p>
      </div>
    )
  }

  return <CatalogCarousel rows={rows} />
}
