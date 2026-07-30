"use client"

import { useState, useCallback } from "react"
import { TbFilter, TbLoader2 } from "react-icons/tb"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerHeader,
  DrawerPopup,
  DrawerTitle,
} from "@components/ui/drawer"
import { CatalogGrid } from "@/app/(store)/_components/catalog-grid"
import { PublicVwStorefrontPlpRow, PublicCategoriesRow } from "@schemas/supazod"
import { useFilterStore } from "@/store/filterStore"
import type { CatalogFilters } from "@schemas/offers"

function dedupeRows(rows: PublicVwStorefrontPlpRow[]) {
  const seen = new Set<string>()
  const uniqueRows: PublicVwStorefrontPlpRow[] = []

  for (const row of rows) {
    if (!row.product_id) continue
    if (seen.has(row.product_id)) continue
    seen.add(row.product_id)
    uniqueRows.push(row)
  }

  return uniqueRows
}

type CatalogPageLayoutProps = {
  category_slug?: PublicCategoriesRow["slug"]
  currentFilters: CatalogFilters
  currentSort: string
  initialOffers: PublicVwStorefrontPlpRow[]
  resultsCount: number
  sidebar: React.ReactNode
  activeFilters: React.ReactNode
  sortDropdown: React.ReactNode
  pagination: React.ReactNode
}

export function CatalogPageLayout({
  initialOffers,
  resultsCount,
  sidebar,
  activeFilters,
  sortDropdown,
  pagination,
}: CatalogPageLayoutProps) {
  const [isFiltersOpen, setIsFiltersOpen] = useState(false)

  const openFilters = useCallback(() => {
    setIsFiltersOpen(true)
  }, [])

  const closeFilters = useCallback(() => {
    setIsFiltersOpen(false)
  }, [])
  const handleFiltersOpenChange = useCallback(
    (open: boolean) => {
      if (!open) closeFilters()
    },
    [closeFilters],
  )

  const isFiltering = useFilterStore(s => s.isFiltering)
  const [prevInitialOffers, setPrevInitialOffers] = useState(initialOffers)

  const [offers, setOffers] = useState<PublicVwStorefrontPlpRow[]>(() =>
    dedupeRows(initialOffers),
  )

  if (initialOffers !== prevInitialOffers) {
    setPrevInitialOffers(initialOffers)
    setOffers(dedupeRows(initialOffers))
  }

  return (
    <>
      <div className='mb-6 flex flex-col justify-between gap-4 border-b border-border/50 pb-4 xl:flex-row xl:items-start'>
        <div className='flex flex-1 flex-col gap-4 md:flex-row md:items-center'>
          <div className='flex shrink-0 items-center gap-4'>
            <Button
              type='button'
              variant='secondary'
              size='sm'
              onClick={openFilters}
              className='flex items-center gap-2 px-4 shadow-xs'
              aria-label='Open filters'
            >
              <TbFilter className='size-4' />
              <span>Filters</span>
            </Button>

            <h2 className='select-none whitespace-nowrap text-sm font-semibold text-muted-foreground'>
              {resultsCount} {resultsCount === 1 ? "Result" : "Results"}
            </h2>
          </div>
          <div className='flex-1'>{activeFilters}</div>
        </div>
        <div className='flex shrink-0 md:justify-end'>{sortDropdown}</div>
      </div>

      <div className='relative w-full min-h-[400px]'>
        <div
          className={`transition-all duration-300 ease-out ${
            isFiltering
              ? "opacity-50 pointer-events-none blur-[2px] scale-[0.99]"
              : "opacity-100 scale-100"
          }`}
        >
          <CatalogGrid rows={offers} />
        </div>

        {isFiltering && (
          <div className='absolute inset-0 z-10 flex items-start justify-center pt-[20vh] pointer-events-none'>
            <div className='flex h-16 w-16 items-center justify-center rounded-2xl bg-card/80 backdrop-blur-sm border border-border shadow-2xl animate-in fade-in zoom-in duration-200'>
              <TbLoader2 className='size-8 animate-spin text-primary' />
            </div>
          </div>
        )}

        {pagination && (
          <div className='mt-10 flex flex-col items-center gap-4 md:mt-16'>
            <div className='w-full flex justify-center'>{pagination}</div>
          </div>
        )}
      </div>

      <Drawer open={isFiltersOpen} onOpenChange={handleFiltersOpenChange}>
        <DrawerPopup position='left' variant='inset' showCloseButton>
          <DrawerHeader>
            <DrawerTitle className='font-heading text-xl font-black text-foreground'>
              Filters
            </DrawerTitle>
          </DrawerHeader>
          <div className='flex-1 overflow-y-auto px-6 pb-10'>{sidebar}</div>
        </DrawerPopup>
      </Drawer>
    </>
  )
}
