"use client"

import { ThemeToggle } from "@components/ui/theme-toggle"
import { AnimatePresence, motion } from "motion/react"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@components/ui/button"
import { useState, useCallback } from "react"
import {
  TbChevronDown,
  TbFlame,
  TbTool,
  TbArrowsExchange,
  TbArrowRight,
} from "react-icons/tb"
import { Logo } from "@components/ui/logo"
import { GlassDrawer } from "@components/ui/glass-drawer"
import { UserEntryLink } from "@/app/(store)/_components/user-entry-link"
import { PublicCategoriesRow, PublicBrandsRow } from "@schemas/supazod"
import { getCdnUrl } from "@/lib/utils/asset"

type MobileDrawerProps = {
  isOpen: boolean
  onClose: () => void
  categories: PublicCategoriesRow[]
  brands: PublicBrandsRow[]
}

export function MobileDrawer({
  isOpen,
  onClose,
  categories,
  brands,
}: MobileDrawerProps) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null)

  const categoryIds = new Set(categories.map(c => c.id))
  const parentCategories = categories.filter(
    (c: PublicCategoriesRow) => !c.parent_id || !categoryIds.has(c.parent_id),
  )

  return (
    <GlassDrawer
      isOpen={isOpen}
      onClose={onClose}
      side='bottom' // Slides beautifully up from the base of the viewport
      header={
        <Logo variant='full' textClassName='text-2xl' iconClassName='h-7 w-7' />
      }
      footer={
        <div className='flex w-full items-center justify-between border-t border-border pt-4'>
          <UserEntryLink onClick={onClose} variant='mobile' />
          <ThemeToggle />
        </div>
      }
    >
      {/* Search Header placeholder if we add one later, currently links */}
      <div className='mb-8 mt-4 grid grid-cols-3 gap-3'>
        <Link
          href='/deals'
          onClick={onClose}
          className='flex flex-col items-center justify-center gap-2 rounded-2xl bg-error-bg/30 border border-error/10 p-4 transition-colors hover:bg-error-bg/50'
        >
          <TbFlame className='h-6 w-6 text-error' />
          <span className='text-xs font-bold text-ink'>Hot Deals</span>
        </Link>
        <Link
          href='/services/repair'
          onClick={onClose}
          className='flex flex-col items-center justify-center gap-2 rounded-2xl bg-primary/5 border border-primary/5 p-4 transition-colors hover:bg-primary/10'
        >
          <TbTool className='h-6 w-6 text-primary' />
          <span className='text-xs font-bold text-ink'>Repairs</span>
        </Link>
        <Link
          href='/services/trade-in'
          onClick={onClose}
          className='flex flex-col items-center justify-center gap-2 rounded-2xl bg-success-bg/30 border border-success/10 p-4 transition-colors hover:bg-success-bg/50'
        >
          <TbArrowsExchange className='h-6 w-6 text-success' />
          <span className='text-xs font-bold text-ink'>Trade In</span>
        </Link>
      </div>

      {/* Category Accordion */}
      <nav className='mb-12 flex flex-col gap-6'>
        {parentCategories.map((cat: PublicCategoriesRow) => (
          <CategoryAccordionItem
            key={cat.id}
            cat={cat}
            expandedCategory={expandedCategory}
            setExpandedCategory={setExpandedCategory}
            categories={categories}
            onClose={onClose}
          />
        ))}

        <Button
          href='/shop'
          onClick={onClose}
          variant='primary'
          className='w-full justify-between pl-6 mt-4 group'
        >
          <span className='text-lg font-bold tracking-wide text-surface'>
            Explore All Categories
          </span>
          <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface/20 text-surface backdrop-blur-md transition-colors group-hover:bg-surface/30'>
            <TbArrowRight className='h-6 w-6 transition-transform group-hover:translate-x-1' />
          </div>
        </Button>
      </nav>

      {/* Brands Carousel */}
      {brands.length > 0 && (
        <div className='mb-4'>
          <h3 className='mb-4 text-sm font-bold uppercase tracking-wider text-ink-muted'>
            Top Brands
          </h3>
          <div className='flex gap-4 overflow-x-auto hide-scrollbar pb-2'>
            {brands.map((brand: PublicBrandsRow) => (
              <Link
                key={brand.slug}
                href={`/shop/brands/${brand.slug}`}
                onClick={onClose}
                className='flex h-16 w-24 shrink-0 items-center justify-center rounded-2xl bg-surface-variant p-3'
              >
                {brand.logo ? (
                  <Image
                    src={getCdnUrl(brand.logo)}
                    alt={brand.name}
                    width={60}
                    height={24}
                    className='object-contain opacity-70'
                  />
                ) : (
                  <span className='text-sm font-bold text-ink-muted'>
                    {brand.name}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </GlassDrawer>
  )
}

type CategoryAccordionItemProps = {
  cat: PublicCategoriesRow
  expandedCategory: string | null
  setExpandedCategory: (id: string | null) => void
  categories: PublicCategoriesRow[]
  onClose: () => void
}

const ACCORDION_INITIAL = { height: 0, opacity: 0 }
const ACCORDION_ANIMATE = { height: "auto", opacity: 1 }
const ACCORDION_EXIT = { height: 0, opacity: 0 }
const ACCORDION_TRANSITION = { duration: 0.3, ease: "easeInOut" as const }

function CategoryAccordionItem({
  cat,
  expandedCategory,
  setExpandedCategory,
  categories,
  onClose,
}: CategoryAccordionItemProps) {
  const isExpanded = expandedCategory === cat.id
  const children = categories.filter(
    (c: PublicCategoriesRow) => c.parent_id === cat.id,
  )
  const hasChildren = children.length > 0

  const handleToggleExpand = useCallback(() => {
    if (hasChildren) {
      setExpandedCategory(isExpanded ? null : cat.id)
    }
  }, [hasChildren, isExpanded, cat.id, setExpandedCategory])

  return (
    <div className='flex flex-col'>
      <button
        type='button'
        onClick={handleToggleExpand}
        className='flex w-full items-center justify-between text-left group'
      >
        {!hasChildren ? (
          <Link
            href={`/shop/${cat.slug}`}
            onClick={onClose}
            className='text-2xl font-bold text-ink w-full'
          >
            {cat.name}
          </Link>
        ) : (
          <span
            className={`text-2xl font-bold transition-colors ${
              isExpanded
                ? "text-primary"
                : "text-ink group-hover:text-ink-muted"
            }`}
          >
            {cat.name}
          </span>
        )}

        {hasChildren && (
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
              isExpanded ? "bg-primary/10" : "bg-surface-variant"
            }`}
          >
            <TbChevronDown
              className={`h-5 w-5 transition-transform duration-300 ${
                isExpanded ? "rotate-180 text-primary" : "text-ink"
              }`}
            />
          </div>
        )}
      </button>

      <AnimatePresence>
        {isExpanded && hasChildren && (
          <motion.div
            initial={ACCORDION_INITIAL}
            animate={ACCORDION_ANIMATE}
            exit={ACCORDION_EXIT}
            transition={ACCORDION_TRANSITION}
            className='overflow-hidden'
          >
            <div className='mt-5 flex flex-col gap-5 pl-5 border-l-2 border-border'>
              <Link
                href={`/shop/${cat.slug}`}
                onClick={onClose}
                className='text-lg font-bold text-primary'
              >
                View All {cat.name}
              </Link>

              {children.map((child: PublicCategoriesRow) => (
                <Link
                  key={child.id}
                  href={`/shop/${child.slug}`}
                  onClick={onClose}
                  className='text-lg font-semibold text-ink-muted active:text-primary'
                >
                  {child.name}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
