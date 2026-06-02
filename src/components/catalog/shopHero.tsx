'use client'

import Image from 'next/image'
import type { Category } from '@app-types/product'
import { getCdnUrl } from '@/lib/utils/asset'

interface ShopHeroProps {
  category?: Category | null
  searchQuery?: string
}

export function ShopHero({ category, searchQuery }: ShopHeroProps) {
  // 1. Determine State
  const isSearch = Boolean(searchQuery)
  const isCategory = Boolean(category)

  // 2. Derive Content
  let title = 'All Devices'
  let description = 'Browse our full catalogue of premium refurbished tech.'
  let imageUrl = null

  if (isSearch) {
    title = `Search results for "${searchQuery}"`
    description = 'Explore the best deals matching your search criteria.'
  } else if (isCategory && category) {
    title = category.name
    description =
      category.description ||
      `Browse our collection of ${category.name.toLowerCase()} at Pedie.`
    imageUrl = category.image ? getCdnUrl(category.image) : null
  }

  return (
    <div className='relative w-full overflow-hidden rounded-3xl bg-surface-variant border border-border/50 min-h-[200px] md:min-h-[240px] flex items-center shadow-sm'>
      {/* BACKGROUND LAYER 
        Handles both the dynamic image overlay and the fallback mesh gradient 
      */}
      {imageUrl ? (
        <>
          {/* Absolute Image pinned to the right */}
          <div className='absolute inset-0 w-full h-full md:w-3/5 md:left-auto md:right-0'>
            <Image
              src={imageUrl}
              alt={category?.name || 'Category image'}
              fill
              priority
              className='object-cover md:object-right object-center opacity-80 dark:opacity-60 mix-blend-multiply dark:mix-blend-screen'
            />
          </div>

          {/* Smart Gradient Overlay to ensure perfect text contrast */}
          <div className='absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-surface-variant via-surface-variant/90 md:via-surface-variant/80 to-transparent' />
        </>
      ) : (
        /* Fallback: Premium Soft Mesh Gradient */
        <div className='absolute inset-0 overflow-hidden pointer-events-none'>
          <div className='absolute -top-[50%] -right-[10%] w-[80%] md:w-[50%] aspect-square rounded-full bg-primary/10 blur-[80px] md:blur-[120px]' />
        </div>
      )}

      {/* CONTENT LAYER
        Text container strictly uses standard ink tokens, which automatically 
        invert perfectly via your Tailwind .dark config.
      */}
      <div className='relative z-10 p-8 md:p-12 lg:p-16 flex flex-col justify-center max-w-2xl'>
        {isSearch && (
          <span className='text-xs font-bold text-primary uppercase tracking-widest mb-3 block'>
            Search Results
          </span>
        )}

        <h1 className='text-3xl md:text-4xl lg:text-5xl font-heading font-black tracking-tight text-ink mb-4 leading-tight'>
          {title}
        </h1>

        <p className='text-base md:text-lg text-ink-muted leading-relaxed font-medium max-w-xl'>
          {description}
        </p>
      </div>
    </div>
  )
}
