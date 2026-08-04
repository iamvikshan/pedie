"use client"

import { ThemeToggle } from "@components/ui/theme-toggle"
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@components/ui/accordion"
import Image from "next/image"
import Link from "next/link"
import { buttonVariants } from "@components/ui/button-variants"
import { cn } from "@utils/cn"
import { useState, useCallback, useMemo } from "react"
import {
  IconChevronDown,
  IconFlame,
  IconTool,
  IconArrowsExchange,
  IconArrowRight,
} from "@tabler/icons-react"
import { Logo } from "@components/ui/logo"
import { DrawerShell } from "@components/particles/drawer-shell"
import { UserEntryLink } from "@/app/(store)/_components/user-entry-link"
import { PublicCategoriesRow, PublicBrandsRow } from "@schemas/supazod"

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
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      side='bottom'
      header={
        <Logo variant='full' textClassName='text-2xl' iconClassName='size-7' />
      }
      footer={
        <div className='flex w-full items-center justify-between border-t border-border pt-4'>
          <UserEntryLink onClick={onClose} variant='mobile' />
          <ThemeToggle />
        </div>
      }
    >
      <div className='mb-8 mt-4 grid grid-cols-3 gap-3'>
        <Link
          href='/shop/collection/hot-deals'
          onClick={onClose}
          className='flex flex-col items-center justify-center gap-2 rounded-2xl bg-destructive/15 border border-destructive/20 p-4 transition-colors hover:bg-destructive/25'
        >
          <IconFlame className='size-6 text-destructive' />
          <span className='text-xs font-bold text-foreground'>Hot Deals</span>
        </Link>
        <Link
          href='/services/repair'
          onClick={onClose}
          className='flex flex-col items-center justify-center gap-2 rounded-2xl bg-primary/5 border border-primary/10 p-4 transition-colors hover:bg-primary/10'
        >
          <IconTool className='size-6 text-primary' />
          <span className='text-xs font-bold text-foreground'>Repairs</span>
        </Link>
        <Link
          href='/services/trade-in'
          onClick={onClose}
          className='flex flex-col items-center justify-center gap-2 rounded-2xl bg-success/15 border border-success/20 p-4 transition-colors hover:bg-success/25'
        >
          <IconArrowsExchange className='size-6 text-success' />
          <span className='text-xs font-bold text-foreground'>Trade In</span>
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

        <div className='w-full mt-4'>
          <Link
            href='/shop'
            onClick={onClose}
            className={cn(
              buttonVariants({ variant: "default" }),
              "w-full justify-between pl-6 rounded-full group h-14",
            )}
          >
            <span className='text-lg font-bold tracking-wide text-primary-foreground'>
              Explore All Categories
            </span>
            <div className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/20 text-primary-foreground backdrop-blur-md transition-colors group-hover:bg-primary-foreground/30'>
              <IconArrowRight className='size-6 transition-transform group-hover:translate-x-1' />
            </div>
          </Link>
        </div>
      </nav>

      {/* Brands Carousel */}
      {brands.length > 0 && (
        <div className='mb-4'>
          <h3 className='mb-4 text-sm font-bold uppercase tracking-wider text-muted-foreground'>
            Top Brands
          </h3>
          <div className='flex gap-4 overflow-x-auto hide-scrollbar pb-2'>
            {brands.map((brand: PublicBrandsRow) => (
              <Link
                key={brand.slug}
                href={`/shop/brands/${brand.slug}`}
                onClick={onClose}
                className='flex h-16 w-24 shrink-0 items-center justify-center rounded-2xl bg-muted p-3'
              >
                {brand.logo ? (
                  <Image
                    src={brand.logo}
                    alt={brand.name}
                    width={60}
                    height={24}
                    className='object-contain opacity-70'
                  />
                ) : (
                  <span className='text-sm font-bold text-muted-foreground'>
                    {brand.name}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </DrawerShell>
  )
}

type CategoryAccordionItemProps = {
  cat: PublicCategoriesRow
  expandedCategory: string | null
  setExpandedCategory: (id: string | null) => void
  categories: PublicCategoriesRow[]
  onClose: () => void
}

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

  // Stable identity, so the accordion is not handed a fresh array every render.
  const openValue = useMemo(
    () => (isExpanded ? [cat.id] : []),
    [isExpanded, cat.id],
  )

  // The open category is owned by the drawer, so opening one closes the last.
  // The accordion reports an array; empty means this one just closed.
  const handleOpenChange = useCallback(
    (value: unknown) => {
      if (!Array.isArray(value)) return
      setExpandedCategory(value.length > 0 ? cat.id : null)
    },
    [cat.id, setExpandedCategory],
  )

  // Leaves navigate, parents expand — the element must match the role.
  // A Link inside a Button is invalid HTML (nested interactive elements) and
  // breaks keyboard activation and assistive-tech semantics for the link.
  //
  // A parent is a DISCLOSURE, so it is an `Accordion` rather than a `Button`
  // wearing `h-auto p-0`: stripping a Button of its own shape dismantles the
  // primitive, and its base `whitespace-nowrap` and centring then fight every
  // long category name. `pedie/no-button-as-container` is what catches that.
  return (
    <div className='flex flex-col'>
      {hasChildren ? (
        <Accordion value={openValue} onValueChange={handleOpenChange}>
          <AccordionItem value={cat.id} className='border-b-0'>
            {/* The vendor's own chevron is hidden in favour of the pill this
                drawer has always used; the pill still turns off the primitive's
                open state, so there is no second source of truth. */}
            <AccordionTrigger className='py-0 text-2xl font-bold text-foreground data-panel-open:text-primary [&>[data-slot=accordion-indicator]]:hidden'>
              {cat.name}
              <span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-muted transition-colors group-data-panel-open:bg-primary/10'>
                <IconChevronDown
                  className='size-5 text-foreground transition-transform duration-300 group-data-panel-open:rotate-180 group-data-panel-open:text-primary'
                  aria-hidden='true'
                />
              </span>
            </AccordionTrigger>

            <AccordionPanel className='pt-0 pb-0'>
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
                    className='text-lg font-semibold text-muted-foreground active:text-primary'
                  >
                    {child.name}
                  </Link>
                ))}
              </div>
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      ) : (
        <Link
          href={`/shop/${cat.slug}`}
          onClick={onClose}
          className='text-2xl font-bold text-foreground'
        >
          {cat.name}
        </Link>
      )}
    </div>
  )
}
