import type { Listing, ProductFamily } from '@app-types/product'
import type { PromiseData } from '@/lib/data/promises'
import { EmptyState } from '@components/ui/emptyState'
import { CatalogCard } from '@/components/catalog/catalogCard'
import { PromiseCard } from '@components/catalog/promiseCard'
import { promises } from '@/lib/data/promises'
import { TbSearch } from 'react-icons/tb'

export type CatalogGridProps = {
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
export type RenderedEntryPromise = {
  type: 'promise'
  key: string
  data: PromiseData
}

export type RenderedEntryItem = {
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

  /**
   * Seed a simple deterministic hash from item IDs so the shuffle
   * is stable across renders (no hydration mismatch) but varies
   * when the underlying dataset changes.
   */
  function seedFromItems(list: (Listing | ProductFamily)[]): number {
    let h = 0
    for (const item of list) {
      const id = 'representative' in item ? item.product.id : item.id
      for (let i = 0; i < id.length; i++) {
        h = (h * 31 + id.charCodeAt(i)) | 0
      }
    }
    return Math.abs(h)
  }

  /** Deterministic pseudo-random number generator (mulberry32). */
  function mulberry32(seed: number) {
    let s = seed | 0
    return () => {
      s = (s + 0x6d2b79f5) | 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  const renderedItems: RenderedEntry[] = []

  const hasPromises = Array.isArray(promises) && promises.length > 0

  if (showPromises && hasPromises) {
    const seed = seedFromItems(items)
    const rand = mulberry32(seed)

    const shuffled = [...promises]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      const itemI = shuffled[i]
      const itemJ = shuffled[j]
      if (itemI !== undefined && itemJ !== undefined) {
        shuffled[i] = itemJ
        shuffled[j] = itemI
      }
    }

    let promiseIdx = 0
    let nextInjectAt = Math.floor(rand() * 3) * 2 + 6
    let flatIdx = 0
    let itemIdx = 0

    while (itemIdx < items.length) {
      const shouldInject =
        promiseIdx < shuffled.length && flatIdx >= nextInjectAt

      if (shouldInject && flatIdx % 2 === 0) {
        const currentPromise = shuffled[promiseIdx]
        if (currentPromise) {
          renderedItems.push({
            type: 'promise',
            key: `promise-${promiseIdx}-${currentPromise.id}`,
            data: currentPromise,
          })
        }
        promiseIdx++
        flatIdx++
        nextInjectAt = flatIdx + (Math.floor(rand() * 3) + 3) * 2
        continue
      }

      const item = items[itemIdx]
      if (item) {
        const key = 'representative' in item ? item.product.id : item.id
        renderedItems.push({ type: 'item', key: `item-${key}`, data: item })
      }
      itemIdx++
      flatIdx++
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
    <div className='grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6'>
      {renderedItems.map((entry, index) => {
        if (entry.type === 'promise') {
          return (
            <div key={entry.key} className='col-span-2 md:col-span-1'>
              <PromiseCard promise={entry.data} />
            </div>
          )
        }
        return (
          <CatalogCard key={entry.key} item={entry.data} priority={index < 4} />
        )
      })}
    </div>
  )
}
