"use client"

import { useBagStore, useHasHydrated } from "@/store/bagStore"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { BagSection } from "./bag-section"
import { Button } from "@components/ui/button"
import { TbShoppingBag, TbGhost2 } from "react-icons/tb"
import { GlassDrawer } from "@components/ui/glass-drawer"
import type { z } from "zod"
import type {
  publicVwStorefrontBagItemsRowSchema,
  publicVwBagTotalsRowSchema,
} from "@schemas/supazod"
import type { ActiveBag } from "@data/orders"

export type BagItemRow = z.infer<typeof publicVwStorefrontBagItemsRowSchema>
export type ActiveOrderTotals = z.infer<typeof publicVwBagTotalsRowSchema>

export type BagDrawerProps = {
  bags: ActiveBag[]
}

export function BagDrawer({ bags }: BagDrawerProps) {
  const { isOpen, closeBagDrawer } = useBagStore()
  const hydrated = useHasHydrated()
  const isMobile = useMediaQuery("(max-width: 768px)")
  const side = isMobile ? "bottom" : "right"

  if (!hydrated) return null

  const itemCount = bags.reduce(
    (sum, bag) =>
      sum + bag.items.reduce((s, item) => s + (item.quantity ?? 1), 0),
    0,
  )

  return (
    <GlassDrawer
      isOpen={isOpen}
      onClose={closeBagDrawer}
      side={side}
      dragToDismiss={isMobile}
      header={
        <h2 className='flex items-center gap-2 text-xl font-extrabold text-ink tracking-tight'>
          <TbShoppingBag className='h-6 w-6 text-primary' />
          Your Bag
          {itemCount > 0 && (
            <span className='flex h-6 min-w-[24px] items-center justify-center rounded-full bg-surface-variant text-xs font-bold text-ink-muted ml-1'>
              {itemCount}
            </span>
          )}
        </h2>
      }
      footer={
        bags.length > 0 ? (
          <Button
            variant='ghost'
            onClick={closeBagDrawer}
            className='w-full text-sm text-ink-muted hover:text-ink'
          >
            Continue Shopping
          </Button>
        ) : undefined
      }
    >
      {itemCount === 0 ? (
        <div className='flex h-full flex-col items-center justify-center text-center'>
          <div className='mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-surface-variant text-ink-muted/50'>
            <TbGhost2 className='h-10 w-10' />
          </div>
          <h3 className='mb-2 text-xl font-bold text-ink'>Your bag is empty</h3>
          <p className='mb-8 text-sm text-ink-muted max-w-[250px]'>
            Looks like you haven&apos;t added anything to your bag yet.
          </p>
          <Button
            href='/shop'
            onClick={closeBagDrawer}
            variant='secondary'
            className='w-full'
          >
            Start Shopping
          </Button>
        </div>
      ) : (
        <div className='flex flex-col gap-6'>
          {bags.map((bag, i) => (
            <BagSection
              key={bag.order.id}
              bag={bag}
              onClose={closeBagDrawer}
              // Bags are oldest-first; expand only the most recent one.
              defaultExpanded={i === bags.length - 1}
            />
          ))}
        </div>
      )}
    </GlassDrawer>
  )
}
