"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState, useRef, useCallback } from "react"
import { PublicCategoriesRow } from "@schemas/supazod"
import { MegaMenu } from "./mega-menu"
import { buttonVariants } from "@components/ui/button-variants"
import { cn } from "@utils/cn"

export function CategoryNav({
  categories,
}: {
  categories: PublicCategoriesRow[]
}) {
  const pathname = usePathname()
  const [activeCategory, setActiveCategory] = useState<string | null>(null)

  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  const DISPLAY_LIMIT = 7
  const visibleCategories = categories.slice(0, DISPLAY_LIMIT)

  const handleMouseEnter = useCallback((slug: string) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    setActiveCategory(slug)
  }, [])

  const handleMouseLeave = useCallback(() => {
    // Give the user 150ms to cross the physical gap before closing
    timeoutRef.current = setTimeout(() => {
      setActiveCategory(null)
    }, 150)
  }, [])

  const handleMenuMouseEnter = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
  }, [])

  const handleCloseMenu = useCallback(() => {
    setActiveCategory(null)
  }, [])

  return (
    <div
      className='relative flex w-full items-center justify-start gap-4'
      onMouseLeave={handleMouseLeave}
    >
      <nav className='flex items-center gap-2 overflow-x-auto py-1 xl:gap-6 hide-scrollbar'>
        {visibleCategories.map(cat => {
          const href = `/shop/${cat.slug}`
          const isActive = pathname === href
          const isHovered = activeCategory === cat.slug

          return (
            <CategoryNavLink
              key={cat.id}
              cat={cat}
              isActive={isActive}
              isHovered={isHovered}
              onHover={handleMouseEnter}
            />
          )
        })}
      </nav>

      {/* Wrap MegaMenu in a div that clears the timeout so hovering the popout keeps it alive! */}
      <div onMouseEnter={handleMenuMouseEnter}>
        <MegaMenu
          categories={categories}
          activeCategory={activeCategory}
          onClose={handleCloseMenu}
        />
      </div>
    </div>
  )
}

type CategoryNavLinkProps = {
  cat: PublicCategoriesRow
  isActive: boolean
  isHovered: boolean
  onHover: (slug: string) => void
}

function CategoryNavLink({
  cat,
  isActive,
  isHovered,
  onHover,
}: CategoryNavLinkProps) {
  const handleMouseEnter = useCallback(() => {
    onHover(cat.slug)
  }, [cat.slug, onHover])

  return (
    <Link
      href={`/shop/${cat.slug}`}
      className={cn(
        buttonVariants({ variant: "ghost" }),
        "relative z-10 whitespace-nowrap rounded-full font-medium",
        // `isHovered` is NOT the CSS hover — it stays true while the pointer is
        // over the MegaMenu this link opened, where `:hover` on the link itself
        // is already false. So the surface has to be set explicitly here; the
        // primitive's `hover:bg-accent` covers only the pointer-on-link case.
        (isActive || isHovered) && "bg-accent text-primary",
      )}
      onMouseEnter={handleMouseEnter}
    >
      {cat.name}
    </Link>
  )
}
