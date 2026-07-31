"use client"

import { useBagStore, useHasHydrated } from "@/store/bagStore"
import { useMediaQuery } from "@hooks/use-media-query"
import { BagSection } from "./bag-section"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { IconShoppingBag, IconGhost2 } from "@tabler/icons-react"
import { DrawerShell } from "@components/particles/drawer-shell"
import type { z } from "@schemas/supazod"
import type { publicVwStorefrontBagItemsRowSchema } from "@schemas/supazod"
import type { ActiveBag } from "@data/orders"
import { Badge } from "@components/ui/badge"

export type BagItemRow = z.infer<typeof publicVwStorefrontBagItemsRowSchema>

export type BagDrawerProps = {
  bags: ActiveBag[]
}

export function BagDrawer({ bags }: BagDrawerProps) {
  const { isOpen, closeBagDrawer } = useBagStore()
  const hydrated = useHasHydrated()
  // `max-md` resolves to (max-width: 767px) from the hook's breakpoint table,
  // which is the same scale the `md:` classes use. The raw string this replaced
  // hard-coded 768 and would have drifted the moment the table moved.
  const isMobile = useMediaQuery("max-md")
  const side = isMobile ? "bottom" : "right"

  if (!hydrated) return null

  const itemCount = bags.reduce(
    (sum, bag) =>
      sum + bag.items.reduce((s, item) => s + (item.quantity ?? 1), 0),
    0,
  )

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={closeBagDrawer}
      side={side}
      header={
        <h2 className='flex items-center gap-2 text-xl font-extrabold text-foreground tracking-tight'>
          <IconShoppingBag className='size-6 text-primary' />
          Your Bag
          {itemCount > 0 && (
            <Badge variant='secondary' className='ml-1 rounded-full'>
              {itemCount}
            </Badge>
          )}
        </h2>
      }
      footer={
        bags.length > 0 ? (
          <Button
            variant='ghost'
            onClick={closeBagDrawer}
            className='w-full text-sm text-muted-foreground hover:text-foreground'
          >
            Continue Shopping
          </Button>
        ) : undefined
      }
    >
      {itemCount === 0 ? (
        <div className='flex h-full flex-col items-center justify-center text-center'>
          <div className='mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted text-muted-foreground/50'>
            <IconGhost2 className='size-10' />
          </div>
          <h3 className='mb-2 text-xl font-bold text-foreground'>
            Your bag is empty
          </h3>
          <p className='mb-8 text-sm text-muted-foreground max-w-[250px]'>
            Looks like you haven&apos;t added anything to your bag yet.
          </p>
          <div className='w-full'>
            <Link
              href='/shop'
              onClick={closeBagDrawer}
              className={cn(buttonVariants({ variant: "secondary" }), "w-full")}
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
    </DrawerShell>
  )
}
