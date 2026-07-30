import { Skeleton } from "@components/ui/skeleton"

export function ProductPageSkeleton() {
  return (
    <output
      className='block pedie-container py-8 md:py-12'
      aria-label='Loading product details'
    >
      {/* Breadcrumbs */}
      <Skeleton className='mb-8 h-5 w-1/3 rounded-md' />

      <div className='mb-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12'>
        {/* LEFT: Gallery */}
        <div className='flex flex-col gap-4'>
          <Skeleton className='aspect-square w-full rounded-[40px]' />
          <div className='flex gap-3'>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className='h-20 w-20 shrink-0 rounded-2xl' />
            ))}
          </div>
        </div>

        {/* RIGHT: Info */}
        <div className='flex flex-col gap-8'>
          <div className='flex flex-col gap-4'>
            <Skeleton className='h-10 w-3/4 rounded-lg md:h-12' />
            <Skeleton className='h-6 w-1/4 rounded-full' />
          </div>
          <Skeleton className='h-10 w-1/3 rounded-lg' />
          <div className='flex flex-col gap-3'>
            <Skeleton className='h-4 w-full rounded-md' />
            <Skeleton className='h-4 w-5/6 rounded-md' />
            <Skeleton className='h-4 w-4/6 rounded-md' />
          </div>
          <div className='mt-4 flex flex-col gap-3'>
            <Skeleton className='h-14 w-full rounded-2xl' />
            <Skeleton className='h-14 w-full rounded-2xl' />
          </div>
        </div>
      </div>
    </output>
  )
}
