'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { TbLayoutGrid } from 'react-icons/tb'
import { Category, CategoryWithChildren } from '@app-types/product'
import { MegaMenu } from './megaMenu'

export function CategoryNav({
  categories,
  categoryTree,
}: {
  categories: Category[]
  categoryTree: CategoryWithChildren[]
}) {
  const pathname = usePathname()
  const [activeCategory, setActiveCategory] = useState<string | null>(null)

  const DISPLAY_LIMIT = 7
  const visibleCategories = categories.slice(0, DISPLAY_LIMIT)
  const hasOverflow = categories.length > DISPLAY_LIMIT

  return (
    // Replaced flex-1 with a full flex row to separate the scroller from the button
    <div
      className='flex w-full items-center justify-between gap-4'
      onMouseLeave={() => setActiveCategory(null)}
    >
      {/* 1. The Scrollable Category List */}
      <nav className='flex items-center gap-2 overflow-x-auto py-1 xl:gap-6 hide-scrollbar'>
        {visibleCategories.map(cat => {
          const href = `/collections/${cat.slug}`
          const isActive = pathname === href
          const isHovered = activeCategory === cat.slug

          return (
            <Link
              key={cat.id}
              href={href}
              className={`relative z-10 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-200 ${
                isActive || isHovered
                  ? 'text-primary'
                  : 'text-ink hover:text-ink-muted'
              }`}
              onMouseEnter={() => setActiveCategory(cat.slug)}
            >
              {cat.name}

              {(isActive || isHovered) && (
                <div className='absolute inset-0 -z-10 rounded-full bg-surface-variant/80 shadow-sm' />
              )}
            </Link>
          )
        })}
      </nav>

      {/* 2. The Docked "Shop All" Button (Never gets cut off!) */}
      {hasOverflow && (
        <Link
          href='/shop'
          className='flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-4 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-surface-variant hover:text-primary'
          onMouseEnter={() => setActiveCategory(null)}
        >
          <TbLayoutGrid className='h-[18px] w-[18px]' />
          Shop All
        </Link>
      )}

      {/* Mega Menu Island */}
      <MegaMenu
        categories={categoryTree}
        activeCategory={activeCategory}
        onClose={() => setActiveCategory(null)}
      />
    </div>
  )
}
