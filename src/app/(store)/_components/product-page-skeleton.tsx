import { Skeleton } from "@components/ui/skeleton"

export function ProductPageSkeleton() {
  return (
    <output
      className='block pedie-container py-8 md:py-12'
      aria-label='Loading product details'
    >
      {/* 1. Breadcrumbs Skeleton */}
      <Skeleton className='mb-8 h-5 w-1/3 rounded-md' />

      <div className='mb-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12'>
        {/* LEFT COLUMN: Gallery Skeleton */}
        <div className='flex flex-col gap-4'>
          {/* Main Squircle Stage */}
          <Skeleton className='aspect-square w-full rounded-[40px]' />
          {/* Thumbnails */}
          <div className='flex gap-3'>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className='h-20 w-20 shrink-0 rounded-2xl' />
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Info Skeleton */}
        <div className='flex flex-col gap-8'>
          {/* Title & Badge */}
          <div className='flex flex-col gap-4'>
            <Skeleton className='h-10 w-3/4 rounded-lg md:h-12' />
            <Skeleton className='h-6 w-1/4 rounded-full' />
          </div>

          {/* Price */}
          <Skeleton className='h-10 w-1/3 rounded-lg' />

          {/* Variant Selector Skeletons */}
          <div className='space-y-8'>
            {/* Color */}
            <div>
              <Skeleton className='mb-3 h-4 w-12 rounded-md' />
              <div className='flex gap-4'>
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className='h-10 w-10 rounded-full' />
                ))}
              </div>
            </div>
            {/* Storage */}
            <div>
              <Skeleton className='mb-3 h-4 w-16 rounded-md' />
              <div className='flex gap-2.5'>
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className='h-10 w-20 rounded-full' />
                ))}
              </div>
            </div>
            {/* Condition Cards */}
            <div>
              <Skeleton className='mb-3 h-4 w-20 rounded-md' />
              <div className='flex flex-col gap-3'>
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className='h-16 w-full rounded-2xl' />
                ))}
              </div>
            </div>
          </div>

          {/* Action Button & Trust Stack */}
          <div className='flex flex-col gap-6 border-t border-border/50 pt-6'>
            <Skeleton className='h-12 w-full rounded-xl' />
            <Skeleton className='h-24 w-full rounded-2xl' />
          </div>
        </div>
      </div>

      {/* BELOW THE FOLD: Bento Grid Skeleton */}
      <div className='mt-12 mb-16'>
        <div className='grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8'>
          <Skeleton className='h-[400px] rounded-3xl lg:col-span-2' />
          <div className='flex flex-col gap-6 lg:col-span-1 lg:gap-8'>
            <Skeleton className='h-[180px] rounded-3xl' />
            <Skeleton className='h-[200px] rounded-3xl' />
          </div>
        </div>
      </div>
    </output>
  )
}
