"use client"

import { useCallback } from "react"
import { useBagStore, useHasHydrated } from "@/store/bagStore"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { BagSection } from "./bag-section"
import { Button, buttonVariants } from "@/components/ui/button"
import Link from "next/link"
import { cn } from "@utils/cn"
import { TbShoppingBag, TbGhost2 } from "react-icons/tb"
import {
  Drawer,
  DrawerClose,
  DrawerFooter,
  DrawerHeader,
  DrawerPopup,
  DrawerTitle,
} from "@components/ui/drawer"
import type { z } from "@schemas/supazod"
import type { publicVwStorefrontBagItemsRowSchema } from "@schemas/supazod"
import type { ActiveBag } from "@data/orders"

export type BagItemRow = z.infer<typeof publicVwStorefrontBagItemsRowSchema>

export type BagDrawerProps = {
  bags: ActiveBag[]
}

export function BagDrawer({ bags }: BagDrawerProps) {
  const { isOpen, closeBagDrawer } = useBagStore()
  const hydrated = useHasHydrated()
  const isMobile = useMediaQuery("(max-width: 768px)")
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) closeBagDrawer()
    },
    [closeBagDrawer],
  )

  if (!hydrated) return null

  const itemCount = bags.reduce(
    (sum, bag) =>
      sum + bag.items.reduce((s, item) => s + (item.quantity ?? 1), 0),
    0,
  )

  return (
    <Drawer open={isOpen} onOpenChange={handleOpenChange}>
      <DrawerPopup
        position={isMobile ? "bottom" : "right"}
        variant={isMobile ? "default" : "inset"}
        showBar={isMobile}
        showCloseButton
      >
        <DrawerHeader>
          <DrawerTitle className='flex items-center gap-2 text-xl font-extrabold tracking-tight'>
            <TbShoppingBag className='size-6 text-primary' />
            Your Bag
            {itemCount > 0 && (
              <span className='ml-1 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground'>
                {itemCount}
              </span>
            )}
          </DrawerTitle>
        </DrawerHeader>

        <div className='flex-1 overflow-y-auto px-6 py-6 text-sm text-foreground'>
          {itemCount === 0 ? (
            <div className='flex h-full flex-col items-center justify-center text-center'>
              <div className='mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted text-muted-foreground/50'>
                <TbGhost2 className='size-10' />
              </div>
              <h3 className='mb-2 text-xl font-bold text-foreground'>
                Your bag is empty
              </h3>
              <p className='mb-8 max-w-[250px] text-sm text-muted-foreground'>
                Looks like you haven&apos;t added anything to your bag yet.
              </p>
              <div className='flex justify-center'>
                <Link
                  href='/shop'
                  onClick={closeBagDrawer}
                  className={cn(buttonVariants({ variant: "secondary" }))}
                >
                  Start Shopping
                </Link>
              </div>
            </div>
          ) : (
            <div className='flex flex-col gap-6'>
              {bags.map((bag, i) => (
                <BagSection
                  key={bag.order.id}
                  bag={bag}
                  onClose={closeBagDrawer}
                  // Bags are most-recent-first; expand the primary top bag.
                  defaultExpanded={i === 0}
                />
              ))}
            </div>
          )}
        </div>

        {bags.length > 0 && (
          <DrawerFooter>
            <DrawerClose
              render={<Button variant='ghost' className='mx-auto text-sm' />}
            >
              Continue Shopping
            </DrawerClose>
          </DrawerFooter>
        )}
      </DrawerPopup>
    </Drawer>
  )
}
