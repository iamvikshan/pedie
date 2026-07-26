import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import type { BreadcrumbSegment } from "@/app/(store)/_components/breadcrumbs"
import { ShopHero } from "@/app/(store)/_components/shop-hero"
import { CatalogGridSkeleton } from "@/app/(store)/_components/shop-grid-skeleton"
import { Button } from "@components/ui/banned-button"
import { TbFilter } from "react-icons/tb"

const EMPTY_SEGMENTS: BreadcrumbSegment[] = []

export function ShopPageSkeleton() {
  return (
    <div className='w-full pedie-container'>
      {/* 1. Instantly Rendered Static Elements */}
      <Breadcrumbs segments={EMPTY_SEGMENTS} />
      <ShopHero category={null} />

      <div className='mt-10'>
        {/* 2. Control Bar Skeleton (Matches CatalogPageLayout exactly) */}
        <div className='mb-6 flex flex-col justify-between gap-4 border-b border-border/50 pb-4 xl:flex-row xl:items-start'>
          <div className='flex flex-1 flex-col gap-4 md:flex-row md:items-center'>
            <div className='flex shrink-0 items-center gap-4'>
              <Button
                type='button'
                variant='secondary'
                size='sm'
                disabled
                className='flex items-center gap-2 px-4 shadow-sm opacity-70'
              >
                <TbFilter className='h-4 w-4' />
                <span>Filters</span>
              </Button>

              {/* Pulsing Results Count Mock */}
              <div className='h-4 w-20 animate-pulse rounded-md bg-surface-variant' />
            </div>

            <div className='flex-1' />
          </div>

          {/* Sort Dropdown Mock */}
          <div className='flex shrink-0 md:justify-end'>
            <div className='h-9 w-40 animate-pulse rounded-full border border-border/50 bg-surface-variant/50' />
          </div>
        </div>

        {/* 3. The Grid Skeleton */}
        <CatalogGridSkeleton count={12} />
      </div>
    </div>
  )
}
