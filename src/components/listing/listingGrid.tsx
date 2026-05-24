import type { ListingGridProps } from '@app-types/ui/components'
import { CatalogGrid } from '@/components/catalog/catalogGrid'

/**
 * Legacy grid wrapper for inventory listings. Delegates to CatalogGrid.
 */
export function ListingGrid({ listings }: ListingGridProps) {
  return (
    <CatalogGrid
      items={listings}
      emptyTitle='No listings found'
      emptyDescription="We couldn't find any specific inventory matching your current filters. Try adjusting your search."
    />
  )
}
