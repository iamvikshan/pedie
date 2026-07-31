import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import type { BreadcrumbSegment } from "@/app/(store)/_components/breadcrumbs"
import { ShopHero } from "@/app/(store)/_components/shop-hero"
import { CatalogGridSkeleton } from "@/app/(store)/_components/shop-grid-skeleton"
import { Button } from "@/components/ui/button"
import { IconFilter } from "@tabler/icons-react"
import { Skeleton } from "@components/ui/skeleton"

const EMPTY_SEGMENTS: BreadcrumbSegment[] = []

export function ShopPageSkeleton() {
  return (
    <div className='w-full pedie-container'>
      <Breadcrumbs segments={EMPTY_SEGMENTS} />
      <ShopHero category={null} />

      <div className='mt-10'>
        <div className='mb-6 flex flex-col justify-between gap-4 border-b border-border/50 pb-4 xl:flex-row xl:items-start'>
          <div className='flex flex-1 flex-col gap-4 md:flex-row md:items-center'>
            <div className='flex shrink-0 items-center gap-4'>
              <Button
                type='button'
                variant='secondary'
                size='sm'
                disabled
                className='flex items-center gap-2 px-4 shadow-xs opacity-70'
              >
                <IconFilter className='size-4' />
                <span>Filters</span>
              </Button>

              <Skeleton className='h-4 w-20 rounded-md' />
            </div>

            <div className='flex-1' />
          </div>

          <div className='flex shrink-0 md:justify-end'>
            <Skeleton className='h-9 w-40 rounded-full border border-border/50' />
          </div>
        </div>

        <CatalogGridSkeleton count={12} />
      </div>
    </div>
  )
}
