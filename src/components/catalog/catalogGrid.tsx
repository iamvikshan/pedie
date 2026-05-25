import type { Listing, ProductFamily } from '@app-types/product'
import type { PromiseData } from '@/lib/data/promises'
import { EmptyState } from '@components/ui/emptyState'
import { CatalogCard } from '@/components/catalog/catalogCard'
import { PromiseCard } from '@components/catalog/promiseCard'
import { promises } from '@/lib/data/promises'
import { TbSearch } from 'react-icons/tb'

export interface CatalogGridProps {
  /** List of items to display – either product listings or product families */
  items: (Listing | ProductFamily)[]
  /** Optional title for empty state */
  emptyTitle?: string
  /** Optional description for empty state */
  emptyDescription?: string
  /** Whether to inject promise cards into the grid */
  showPromises?: boolean
}

/**
 * Internal representation of a rendered entry in the grid.
 * "promise" entries render a {@link PromiseCard}, while "item" entries render a {@link CatalogCard}.
 */
export interface RenderedEntryPromise {
  type: 'promise'
  key: string
  data: PromiseData
}

export interface RenderedEntryItem {
  type: 'item'
  key: string
  data: Listing | ProductFamily
}

type RenderedEntry = RenderedEntryPromise | RenderedEntryItem

export function CatalogGrid({
  items,
  emptyTitle,
  emptyDescription,
  showPromises = true,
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

  const renderedItems: RenderedEntry[] = []
  const chunkSize = 12

  const hasPromises = Array.isArray(promises) && promises.length > 0

  if (showPromises && hasPromises) {
    const totalChunks = Math.ceil(items.length / chunkSize)
    for (let chunkIdx = 0; chunkIdx < totalChunks; chunkIdx++) {
      const start = chunkIdx * chunkSize
      const end = Math.min(start + chunkSize, items.length)
      const chunk = items.slice(start, end)

      const promiseData = promises[chunkIdx % promises.length]
      const injectOffset = ((chunkIdx * 3) % 8) + 3

      let injected = false
      for (let i = 0; i < chunk.length; i++) {
        if (i === injectOffset) {
          renderedItems.push({
            type: 'promise',
            key: `promise-${chunkIdx}-${promiseData.id}`,
            data: promiseData,
          })
          injected = true
        }
        const item = chunk[i]
        const key = 'representative' in item ? item.product.id : item.id
        renderedItems.push({
          type: 'item',
          key: `item-${key}`,
          data: item,
        })
      }

      if (!injected && chunk.length > 0) {
        renderedItems.push({
          type: 'promise',
          key: `promise-${chunkIdx}-${promiseData.id}`,
          data: promiseData,
        })
      }
    }
  } else {
    for (const item of items) {
      const key = 'representative' in item ? item.product.id : item.id
      renderedItems.push({
        type: 'item',
        key: `item-${key}`,
        data: item,
      })
    }
  }

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6'>
      {renderedItems.map(entry => {
        if (entry.type === 'promise') {
          return <PromiseCard key={entry.key} promise={entry.data} />
        }
        return <CatalogCard key={entry.key} item={entry.data} />
      })}
    </div>
  )
}
