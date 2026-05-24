'use client'

import { forwardRef, type HTMLAttributes } from 'react'
import type { Listing, ProductFamily } from '@app-types/product'
import { LayoutScroller } from '@components/ui/layoutScroller'
import { CatalogCard } from '@/components/catalog/catalogCard'
import { motion } from 'motion/react'
import { staggerItem } from '@lib/motion'

export interface CatalogCarouselProps extends HTMLAttributes<HTMLDivElement> {
  items: (Listing | ProductFamily)[]
}

export const CatalogCarousel = forwardRef<HTMLDivElement, CatalogCarouselProps>(
  ({ items, ...props }, ref) => {
    if (!items || items.length === 0) return null

    return (
      <LayoutScroller ref={ref} {...props}>
        {items.map(item => {
          const key = 'representative' in item ? item.product.id : item.id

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
  }
)

CatalogCarousel.displayName = 'CatalogCarousel'
