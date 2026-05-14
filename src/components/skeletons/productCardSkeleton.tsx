export function ProductCardSkeleton() {
  return (
    <div
      className='flex flex-col glass rounded-lg shadow-sm overflow-hidden border border-border animate-pulse'
      role='status'
      aria-label='Loading'
    >
      {/* Image placeholder */}
      <div className='aspect-[3/4] bg-surface-variant w-full' />

      {/* Content section */}
      <div className='p-4 flex flex-col flex-grow'>
        <div className='h-5 w-3/4 rounded bg-surface-variant mb-2' />

        {/* Pricing area */}
        <div className='mt-auto pt-3 border-t border-border'>
          <div className='h-6 w-1/3 rounded bg-surface-variant' />
        </div>
      </div>
    </div>
  )
}
