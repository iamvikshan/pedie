import { Skeleton } from "@components/ui/skeleton"

export function ProductCardSkeleton() {
  return (
    <output
      className='flex h-full flex-col rounded-3xl border border-border/50 bg-card p-3 shadow-sm'
      aria-label='Loading product...'
    >
      {/* Image squircle with fake badge */}
      <div className='relative mb-4 aspect-square w-full overflow-hidden'>
        <Skeleton className='h-full w-full rounded-2xl' />
        <Skeleton className='absolute left-3 top-3 h-5 w-16 rounded-full' />
      </div>

      {/* Content section */}
      <div className='flex flex-grow flex-col px-2 pb-2'>
        <Skeleton className='mb-2 h-5 w-3/4 rounded-md' />
        <Skeleton className='mb-6 h-4 w-1/2 rounded-md' />

        {/* Pricing area */}
        <div className='mt-auto flex items-center justify-between pt-2'>
          <div className='flex flex-col gap-1'>
            <Skeleton className='h-3 w-10 rounded' />
            <Skeleton className='h-6 w-24 rounded-md' />
          </div>
          <Skeleton className='size-10 rounded-full' />
        </div>
      </div>
    </output>
  )
}
