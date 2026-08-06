import type { PromiseData } from "@/config/promises"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@components/ui/empty"
import { OfferCard } from "@/app/(store)/_components/offer-card"
import { PromiseCard } from "@/app/(store)/_components/promise-card"
import { promises } from "@/config/promises"
import { IconSearch } from "@tabler/icons-react"
import type { PublicVwOfferCardsRow } from "@schemas/supazod"

export type CatalogGridProps = {
  rows: PublicVwOfferCardsRow[]
  emptyTitle?: string
  emptyDescription?: string
  showPromises?: boolean
}

export type RenderedEntryPromise = {
  type: "promise"
  key: string
  data: PromiseData
}

export type RenderedEntryItem = {
  type: "item"
  key: string
  data: PublicVwOfferCardsRow
}

type RenderedEntry = RenderedEntryPromise | RenderedEntryItem

function seedFromItems(list: PublicVwOfferCardsRow[]): number {
  let h = 0
  for (const item of list) {
    const id = item.product_id ?? ""
    for (let i = 0; i < id.length; i++) {
      h = (h * 31 + id.charCodeAt(i)) | 0
    }
  }
  return Math.abs(h)
}

function mulberry32(seed: number) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function getRenderedItemsWithPromises(
  rows: PublicVwOfferCardsRow[],
  promisesList: PromiseData[],
): RenderedEntry[] {
  const renderedItems: RenderedEntry[] = []
  const seed = seedFromItems(rows)
  const rand = mulberry32(seed)

  const shuffled = [...promisesList]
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

  while (itemIdx < rows.length) {
    const shouldInject = promiseIdx < shuffled.length && flatIdx >= nextInjectAt

    if (shouldInject && flatIdx % 2 === 0) {
      const currentPromise = shuffled[promiseIdx]
      if (currentPromise) {
        renderedItems.push({
          type: "promise",
          key: `promise-${promiseIdx.toString()}-${currentPromise.id}`,
          data: currentPromise,
        })
      }
      promiseIdx++
      flatIdx++
      nextInjectAt = flatIdx + (Math.floor(rand() * 3) + 3) * 2
      continue
    }

    const item = rows[itemIdx]
    if (item) {
      renderedItems.push({
        type: "item",
        // Keyed by OFFER. A product contributes one card per offer type now, so
        // `product_id` repeats within the grid and React would reconcile two
        // different cards as the same node.
        key: `item-${item.offer_id}`,
        data: item,
      })
    }
    itemIdx++
    flatIdx++
  }
  return renderedItems
}

export function CatalogGrid({
  rows,
  emptyTitle,
  emptyDescription,
  showPromises = true,
}: CatalogGridProps) {
  if (rows.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          {/* `variant="icon"` fans two ghost cards behind the glyph — the
              primitive's own treatment, replacing the flat 64px icon on a
              muted slab the hand-rolled EmptyState used. */}
          <EmptyMedia variant='icon'>
            <IconSearch />
          </EmptyMedia>
          <EmptyTitle>{emptyTitle ?? "No items found"}</EmptyTitle>
          <EmptyDescription>
            {emptyDescription ??
              "We couldn't find any items matching your current filters. Try adjusting your search."}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  const hasPromises = Array.isArray(promises) && promises.length > 0
  const renderedItems: RenderedEntry[] =
    showPromises && hasPromises
      ? getRenderedItemsWithPromises(rows, promises)
      : rows.map(item => ({
          type: "item",
          // Keyed by OFFER. A product contributes one card per offer type now, so
          // `product_id` repeats within the grid and React would reconcile two
          // different cards as the same node.
          key: `item-${item.offer_id}`,
          data: item,
        }))

  return (
    <div className='grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6'>
      {renderedItems.map((entry, index) => {
        if (entry.type === "promise") {
          return (
            <div key={entry.key} className='col-span-2 md:col-span-1'>
              <PromiseCard promise={entry.data} />
            </div>
          )
        }
        return (
          <OfferCard key={entry.key} offer={entry.data} priority={index < 4} />
        )
      })}
    </div>
  )
}
