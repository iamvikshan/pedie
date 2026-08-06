"use client"

import { forwardRef, type HTMLAttributes } from "react"
import { LayoutScroller } from "@/app/(store)/_components/layout-scroller"
import { OfferCard } from "@/app/(store)/_components/offer-card"
import { motion } from "motion/react"
import { fadeInUp } from "@lib/motion"
import type { PublicVwOfferCardsRow } from "@schemas/supazod"

export type CatalogCarouselProps = {
  rows: PublicVwOfferCardsRow[]
} & HTMLAttributes<HTMLDivElement>

export const CatalogCarousel = forwardRef<HTMLDivElement, CatalogCarouselProps>(
  ({ rows, ...props }, ref) => {
    if (rows.length === 0) return null

    return (
      <LayoutScroller ref={ref} {...props}>
        {rows.map(row => {
          return (
            <motion.div
              // Keyed by OFFER. A product now contributes one card per offer
              // type, so `product_id` repeats and React would reconcile two
              // different cards as one.
              key={row.offer_id}
              className='flex w-[240px] shrink-0 snap-start md:w-[280px]'
              variants={fadeInUp}
            >
              <OfferCard offer={row} />
            </motion.div>
          )
        })}
      </LayoutScroller>
    )
  },
)

CatalogCarousel.displayName = "CatalogCarousel"
