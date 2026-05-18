export function ProductPageSkeleton() {
  return (
    <section
      className='pedie-container py-8 md:py-12'
      role='status'
      aria-label='Loading product details'
    >
      {/* 1. Breadcrumbs Skeleton */}
      <div className='mb-8 h-5 w-1/3 animate-pulse rounded-md bg-surface-variant' />

      <div className='mb-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12'>
        {/* LEFT COLUMN: Gallery Skeleton */}
        <div className='flex flex-col gap-4'>
          {/* Main Squircle Stage */}
          <div className='aspect-square w-full animate-pulse rounded-[40px] bg-surface-variant' />
          {/* Thumbnails */}
          <div className='flex gap-3'>
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className='h-20 w-20 shrink-0 animate-pulse rounded-2xl bg-surface-variant'
              />
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Info Skeleton */}
        <div className='flex flex-col gap-8'>
          {/* Title & Badge */}
          <div className='flex flex-col gap-4'>
            <div className='h-10 w-3/4 animate-pulse rounded-lg bg-surface-variant md:h-12' />
            <div className='h-6 w-1/4 animate-pulse rounded-full bg-surface-variant' />
          </div>

          {/* Price */}
          <div className='h-10 w-1/3 animate-pulse rounded-lg bg-surface-variant' />

          {/* Variant Selector Skeletons */}
          <div className='space-y-8'>
            {/* Color */}
            <div>
              <div className='mb-3 h-4 w-12 animate-pulse rounded-md bg-surface-variant' />
              <div className='flex gap-4'>
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className='h-10 w-10 animate-pulse rounded-full bg-surface-variant'
                  />
                ))}
              </div>
            </div>
            {/* Storage */}
            <div>
              <div className='mb-3 h-4 w-16 animate-pulse rounded-md bg-surface-variant' />
              <div className='flex gap-2.5'>
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className='h-10 w-20 animate-pulse rounded-full bg-surface-variant'
                  />
                ))}
              </div>
            </div>
            {/* Condition Cards */}
            <div>
              <div className='mb-3 h-4 w-20 animate-pulse rounded-md bg-surface-variant' />
              <div className='flex flex-col gap-3'>
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className='h-16 w-full animate-pulse rounded-2xl bg-surface-variant'
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Action Button & Trust Stack */}
          <div className='flex flex-col gap-6 border-t border-border/50 pt-6'>
            <div className='h-12 w-full animate-pulse rounded-xl bg-surface-variant' />
            <div className='h-24 w-full animate-pulse rounded-2xl bg-surface-variant' />
          </div>
        </div>
      </div>

      {/* BELOW THE FOLD: Bento Grid Skeleton */}
      <div className='mt-12 mb-16'>
        <div className='grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8'>
          <div className='h-[400px] animate-pulse rounded-3xl bg-surface-variant lg:col-span-2' />
          <div className='flex flex-col gap-6 lg:col-span-1 lg:gap-8'>
            <div className='h-[180px] animate-pulse rounded-3xl bg-surface-variant' />
            <div className='h-[200px] animate-pulse rounded-3xl bg-surface-variant' />
          </div>
        </div>
      </div>
    </section>
  )
}
