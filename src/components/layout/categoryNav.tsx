'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useRef } from 'react' // <-- Add useRef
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

  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  const DISPLAY_LIMIT = 7
  const visibleCategories = categories.slice(0, DISPLAY_LIMIT)
  const hasOverflow = categories.length > DISPLAY_LIMIT

  const handleMouseEnter = (slug: string) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    setActiveCategory(slug)
  }

  const handleMouseLeave = () => {
    // Give the user 150ms to cross the physical gap before closing
    timeoutRef.current = setTimeout(() => {
      setActiveCategory(null)
    }, 150)
  }

  return (
    <div
      className='relative flex w-full items-center justify-between gap-4'
      onMouseLeave={handleMouseLeave} // <-- Attached debounce here
    >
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
              onMouseEnter={() => handleMouseEnter(cat.slug)}
            >
              {cat.name}

              {(isActive || isHovered) && (
                <div className='absolute inset-0 -z-10 rounded-full bg-surface-variant/80 shadow-sm' />
              )}
            </Link>
          )
        })}
      </nav>

      {hasOverflow && (
        <Link
          href='/shop'
          className='flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-4 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-surface-variant hover:text-primary'
          onMouseEnter={() => handleMouseEnter('')} // Closes menu safely if hovering the button
        >
          <TbLayoutGrid className='h-[18px] w-[18px]' />
          All Categories
        </Link>
      )}

      {/* Wrap MegaMenu in a div that clears the timeout so hovering the popout keeps it alive! */}
      <div
        onMouseEnter={() => {
          if (timeoutRef.current) clearTimeout(timeoutRef.current)
        }}
      >
        <MegaMenu
          categories={categoryTree}
          activeCategory={activeCategory}
          onClose={() => setActiveCategory(null)}
        />
      </div>
    </div>
  )
}
