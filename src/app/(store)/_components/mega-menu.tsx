"use client"

import { useCallback } from "react"
import { PublicCategoriesRow } from "@schemas/supazod"
import Image from "next/image"
import Link from "next/link"
import { TbArrowRight } from "react-icons/tb"
import { GlassPopout } from "@/app/(store)/_components/glass-popout"
import { getCdnUrl } from "@/lib/utils/asset"

type MegaMenuProps = {
  categories: PublicCategoriesRow[]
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

  const children = activeData
    ? categories.filter(
        (c: PublicCategoriesRow) => c.parent_id === activeData.id,
      )
    : []

  const showMenu = !!activeData && children.length > 0

  const handleImageError = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      e.currentTarget.style.display = "none"
    },
    [],
  )

  return (
    <GlassPopout
      isOpen={showMenu && !!activeData}
      onClose={onClose}
      withOverlay={true} // Spotlight blur for the MegaMenu!
      // This centers the GlassPopout perfectly under the header
      className='top-full mt-2 left-0 right-0 mx-auto w-full max-w-5xl p-6'
    >
      {activeData && (
        <div className='grid grid-cols-4 gap-8'>
          {/* LEFT SIDE: 70% Links Grid (col-span-3) */}
          <div className='col-span-3 grid grid-cols-3 gap-4'>
            {children.slice(0, 9).map((child: PublicCategoriesRow) => (
              <Link
                key={child.id}
                href={`/shop/${child.slug}`}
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

          {/* RIGHT SIDE */}
          <div className='col-span-1'>
            <Link
              href={`/shop/${activeData.slug}`}
              onClick={onClose}
              className='group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface-variant transition-colors hover:border-primary/50 hover:shadow-md'
            >
              {/* Image Area */}
              <div className='relative h-40 w-full overflow-hidden bg-surface-sunken'>
                {activeData.image && (
                  <Image
                    src={getCdnUrl(activeData.image)}
                    alt={activeData.name}
                    fill
                    className='object-cover transition-transform duration-500 group-hover:scale-105'
                    onError={handleImageError}
                  />
                )}
              </div>

              {/* Text & CTA Area */}
              <div className='flex flex-1 flex-col justify-between p-5'>
                <div>
                  <h4 className='text-base font-bold text-ink'>
                    Shop All {activeData.name}
                  </h4>
                  <p className='mt-1 text-xs text-ink-muted'>
                    Explore the full collection of premium refurbished{" "}
                    {activeData.name.toLowerCase()}.
                  </p>
                </div>
                <div className='mt-4 flex items-center gap-1.5 text-sm font-bold text-primary'>
                  View All{" "}
                  <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
                </div>
              </div>
            </Link>
          </div>
        </div>
      )}
    </GlassPopout>
  )
}
