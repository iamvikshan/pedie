import { Skeleton } from "@components/ui/skeleton"

export function ProductCardSkeleton() {
  return (
    <output
      className='flex h-full flex-col rounded-3xl border border-border/50 bg-card p-3 shadow-sm'
      aria-label='Loading product...'
    >
      {/* `animate-pulse` used to sit on this card while the placeholder shapes
          were static, so the real chrome — the border and the shadow — faded in
          and out along with them. The card is a real surface; only the shapes
          standing in for content should move. */}

      {/* Image plate, keeping the chip where the condition badge lands. */}
      <Skeleton className='relative mb-4 aspect-square w-full overflow-hidden rounded-2xl'>
        <div className='absolute left-3 top-3 h-5 w-16 rounded-full bg-card/50' />
      </Skeleton>

      <div className='flex flex-grow flex-col px-2 pb-2'>
        {/* Title */}
        <Skeleton className='mb-2 h-5 w-3/4 rounded-md' />
        {/* Subtitle / specs */}
        <Skeleton className='mb-6 h-4 w-1/2 rounded-md' />

        {/* Pricing area */}
        <div className='mt-auto flex items-center justify-between pt-2'>
          <div className='flex flex-col gap-1'>
            <Skeleton className='h-3 w-10' />
            <Skeleton className='h-6 w-24 rounded-md' />
          </div>
          {/* Add button */}
          <Skeleton className='size-10 rounded-full' />
        </div>
      </div>
    </output>
  )
}
