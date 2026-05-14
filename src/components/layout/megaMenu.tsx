'use client'

import { CategoryWithChildren } from '@app-types/product'
import { AnimatePresence, motion } from 'framer-motion'
import Image from 'next/image'
import Link from 'next/link'
import { TbArrowRight } from 'react-icons/tb'

// Fallback images in case a category doesn't have an image_url in the DB
const CATEGORY_IMAGES: Record<string, string> = {
  smartphones: '/images/categories/smartphones.jpg',
  laptops: '/images/categories/laptops.jpg',
  tablets: '/images/categories/tablets.jpg',
  accessories: '/images/categories/accessories.jpg',
  wearables: '/images/categories/wearables.jpg',
  audio: '/images/categories/audio.jpg',
  gaming: '/images/categories/gaming.jpg',
}

interface MegaMenuProps {
  categories: CategoryWithChildren[]
  activeCategory: string | null
  onClose: () => void
}

export function MegaMenu({
  categories,
  activeCategory,
  onClose,
}: MegaMenuProps) {
  const activeData = activeCategory
    ? categories.find(c => c.slug === activeCategory)
    : null

  const showMenu =
    !!activeData && !!activeData.children && activeData.children.length > 0

  return (
    <AnimatePresence>
      {showMenu && activeData && (
        <motion.div
          key={activeCategory}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 5, scale: 0.98 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className='absolute top-full left-0 right-0 z-40 pt-4'
        >
          {/* The Floating Island */}
          <div className='mx-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-border glass p-6 shadow-2xl'>
            <div className='grid grid-cols-4 gap-8'>
              {/* LEFT SIDE: 70% Links Grid (col-span-3) */}
              <div className='col-span-3 grid grid-cols-3 gap-4'>
                {activeData.children!.slice(0, 9).map(child => (
                  <Link
                    key={child.id}
                    href={`/collections/${child.slug}`}
                    className='group flex flex-col rounded-2xl p-4 transition-colors duration-200 hover:bg-ink/5'
                    onClick={onClose}
                  >
                    <span className='text-sm font-bold text-ink transition-colors group-hover:text-primary'>
                      {child.name}
                    </span>
                    {child.description && (
                      <span className='mt-1 line-clamp-2 text-xs text-ink-muted transition-colors group-hover:text-ink'>
                        {child.description}
                      </span>
                    )}
                  </Link>
                ))}
              </div>

              {/* RIGHT SIDE: 30% Featured Promo Card (col-span-1) */}
              <div className='col-span-1'>
                <Link
                  href={`/collections/${activeData.slug}`}
                  onClick={onClose}
                  className='group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface-variant transition-colors hover:border-primary/50 hover:shadow-md'
                >
                  {/* Image Area */}
                  <div className='relative h-40 w-full overflow-hidden bg-surface-sunken'>
                    <Image
                      src={
                        activeData.image_url ||
                        CATEGORY_IMAGES[activeData.slug] ||
                        ''
                      }
                      alt={activeData.name}
                      fill
                      className='object-cover transition-transform duration-500 group-hover:scale-105'
                      onError={e => {
                        // Graceful fallback if image is missing
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  </div>

                  {/* Text & CTA Area */}
                  <div className='flex flex-1 flex-col justify-between p-5'>
                    <div>
                      <h4 className='text-base font-bold text-ink'>
                        Shop All {activeData.name}
                      </h4>
                      <p className='mt-1 text-xs text-ink-muted'>
                        Explore the full collection of premium refurbished{' '}
                        {activeData.name.toLowerCase()}.
                      </p>
                    </div>
                    <div className='mt-4 flex items-center gap-1.5 text-sm font-bold text-primary'>
                      View All{' '}
                      <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
                    </div>
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
