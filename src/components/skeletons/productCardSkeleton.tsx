export function ProductCardSkeleton() {
  return (
    <div
      className='flex flex-col rounded-3xl border border-border/50 bg-surface p-3 shadow-sm animate-pulse h-full'
      role='status'
      aria-label='Loading product...'
    >
      {/* Image Squircle with fake badge */}
      <div className='relative aspect-square w-full rounded-2xl bg-surface-variant mb-4 overflow-hidden'>
        <div className='absolute left-3 top-3 h-5 w-16 rounded-full bg-surface/50' />
      </div>

      {/* Content section */}
      <div className='flex flex-col flex-grow px-2 pb-2'>
        {/* Fake Title */}
        <div className='h-5 w-3/4 rounded-md bg-surface-variant mb-2' />
        {/* Fake Subtitle/Specs */}
        <div className='h-4 w-1/2 rounded-md bg-surface-variant mb-6' />

        {/* Pricing area */}
        <div className='mt-auto flex items-center justify-between pt-2'>
          <div className='flex flex-col gap-1'>
            <div className='h-3 w-10 rounded bg-surface-variant' />
            <div className='h-6 w-24 rounded-md bg-surface-variant' />
          </div>
          {/* Fake Add Button */}
          <div className='h-10 w-10 rounded-full bg-surface-variant' />
        </div>
      </div>
    </div>
  )
}
