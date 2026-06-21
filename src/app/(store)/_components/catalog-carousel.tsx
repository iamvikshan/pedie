"use client"

import { forwardRef, type HTMLAttributes } from "react"
import type { Listing, ProductFamily } from "@app-types/inventory"
import { LayoutScroller } from "@/app/(store)/_components/layout-scroller"
import { CatalogCard } from "@/app/(store)/_components/catalog-card"
import { motion } from "motion/react"
import { staggerItem } from "@lib/motion"

export type CatalogCarouselProps = {
  items: (Listing | ProductFamily)[]
} & HTMLAttributes<HTMLDivElement>

export const CatalogCarousel = forwardRef<HTMLDivElement, CatalogCarouselProps>(
  ({ items, ...props }, ref) => {
    if (items.length === 0) return null

    return (
      <LayoutScroller ref={ref} {...props}>
        {items.map(item => {
          const key = "representative" in item ? item.product.id : item.id

          return (
            <motion.div
              key={key}
              className='flex w-[240px] shrink-0 snap-start md:w-[280px]'
              variants={staggerItem}
            >
              <CatalogCard item={item} />
            </motion.div>
          )
        })}
      </LayoutScroller>
    )
  },
)

CatalogCarousel.displayName = "CatalogCarousel"
