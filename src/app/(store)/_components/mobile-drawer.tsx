"use client"

import { ThemeToggle } from "@components/ui/theme-toggle"
import Image from "next/image"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@utils/cn"
import { useCallback } from "react"
import { TbFlame, TbTool, TbArrowsExchange, TbArrowRight } from "react-icons/tb"
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@components/ui/accordion"
import { Logo } from "@components/ui/logo"
import {
  Drawer,
  DrawerFooter,
  DrawerHeader,
  DrawerPopup,
} from "@components/ui/drawer"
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
  const categoryIds = new Set(categories.map(c => c.id))
  const parentCategories = categories.filter(
    (c: PublicCategoriesRow) => !c.parent_id || !categoryIds.has(c.parent_id),
  )
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) onClose()
    },
    [onClose],
  )

  return (
    <Drawer open={isOpen} onOpenChange={handleOpenChange}>
      <DrawerPopup position='bottom' showBar showCloseButton>
        <DrawerHeader>
          <Logo
            variant='full'
            textClassName='text-2xl'
            iconClassName='size-7'
          />
        </DrawerHeader>

        <div className='flex-1 overflow-y-auto px-6 py-4'>
          <div className='mb-8 mt-4 grid grid-cols-3 gap-3'>
            <Link
              href='/shop/collection/hot-deals'
              onClick={onClose}
              className='flex flex-col items-center justify-center gap-2 rounded-2xl bg-destructive/15 border border-destructive/20 p-4 transition-colors hover:bg-destructive/25'
            >
              <TbFlame className='size-6 text-destructive' />
              <span className='text-xs font-bold text-foreground'>
                Hot Deals
              </span>
            </Link>
            <Link
              href='/services/repair'
              onClick={onClose}
              className='flex flex-col items-center justify-center gap-2 rounded-2xl bg-primary/5 border border-primary/10 p-4 transition-colors hover:bg-primary/10'
            >
              <TbTool className='size-6 text-primary' />
              <span className='text-xs font-bold text-foreground'>Repairs</span>
            </Link>
            <Link
              href='/services/trade-in'
              onClick={onClose}
              className='flex flex-col items-center justify-center gap-2 rounded-2xl bg-success/15 border border-success/20 p-4 transition-colors hover:bg-success/25'
            >
              <TbArrowsExchange className='size-6 text-success' />
              <span className='text-xs font-bold text-foreground'>
                Trade In
              </span>
            </Link>
          </div>

          {/* Category Accordion */}
          <nav className='mb-12 flex flex-col gap-6'>
            <Accordion>
              {parentCategories.map((cat: PublicCategoriesRow) => (
                <CategoryAccordionItem
                  key={cat.id}
                  cat={cat}
                  categories={categories}
                  onClose={onClose}
                />
              ))}
            </Accordion>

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
                  <TbArrowRight className='size-6 transition-transform group-hover:translate-x-1' />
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
        </div>

        <DrawerFooter>
          <div className='flex w-full items-center justify-between border-t border-border pt-4'>
            <UserEntryLink onClick={onClose} variant='mobile' />
            <ThemeToggle />
          </div>
        </DrawerFooter>
      </DrawerPopup>
    </Drawer>
  )
}

type CategoryAccordionItemProps = {
  cat: PublicCategoriesRow
  categories: PublicCategoriesRow[]
  onClose: () => void
}

function CategoryAccordionItem({
  cat,
  categories,
  onClose,
}: CategoryAccordionItemProps) {
  const children = categories.filter(
    (c: PublicCategoriesRow) => c.parent_id === cat.id,
  )
  const hasChildren = children.length > 0

  // Leaf categories navigate directly; only parents become accordion items.
  if (!hasChildren) {
    return (
      <Link
        href={`/shop/${cat.slug}`}
        onClick={onClose}
        className='text-2xl font-bold text-foreground'
      >
        {cat.name}
      </Link>
    )
  }

  return (
    <AccordionItem value={cat.id} className='border-b-0'>
      <AccordionTrigger className='py-0 text-2xl font-bold text-foreground hover:text-primary data-panel-open:text-primary'>
        {cat.name}
      </AccordionTrigger>
      <AccordionPanel>
        <div className='mt-5 flex flex-col gap-5 border-l-2 border-border pl-5'>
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
  )
}
