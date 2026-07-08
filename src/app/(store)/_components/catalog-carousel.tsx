"use client"

import { forwardRef, type HTMLAttributes } from "react"
import { LayoutScroller } from "@/app/(store)/_components/layout-scroller"
import { CatalogCard } from "@/app/(store)/_components/catalog-card"
import { motion } from "motion/react"
import { staggerItem } from "@lib/motion"
import type { PublicVwStorefrontOfferGridRow } from "@app-types/supazod"

export type CatalogCarouselProps = {
  rows: PublicVwStorefrontOfferGridRow[]
} & HTMLAttributes<HTMLDivElement>

export const CatalogCarousel = forwardRef<HTMLDivElement, CatalogCarouselProps>(
  ({ rows, ...props }, ref) => {
    if (rows.length === 0) return null

    return (
      <LayoutScroller ref={ref} {...props}>
        {rows.map(row => {
          return (
            <motion.div
              key={row.offer_id}
              className='flex w-[240px] shrink-0 snap-start md:w-[280px]'
              variants={staggerItem}
            >
              <CatalogCard row={row} />
            </motion.div>
          )
        })}
      </LayoutScroller>
    )
  },
)

CatalogCarousel.displayName = "CatalogCarousel"
