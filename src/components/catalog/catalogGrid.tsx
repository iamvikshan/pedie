import type { Listing, ProductFamily } from '@app-types/product'
import { EmptyState } from '@components/ui/emptyState'
import { CatalogCard } from '@/components/catalog/catalogCard'
import { TbSearch } from 'react-icons/tb'

export interface CatalogGridProps {
  items: (Listing | ProductFamily)[]
  emptyTitle?: string
  emptyDescription?: string
}

export function CatalogGrid({
  items,
  emptyTitle,
  emptyDescription,
}: CatalogGridProps) {
  if (!items || items.length === 0) {
    return (
      <EmptyState
        icon={TbSearch}
        title={emptyTitle ?? 'No items found'}
        description={
          emptyDescription ??
          "We couldn't find any items matching your current filters. Try adjusting your search."
        }
      />
    )
  }

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'>
      {items.map(item => {
        const key = 'representative' in item ? item.product.id : item.id
        return <CatalogCard key={key} item={item} />
      })}
    </div>
  )
}
