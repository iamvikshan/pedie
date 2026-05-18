export function HeroBannerSkeleton() {
  return (
    <div
      className='relative w-full h-[340px] md:h-[420px] overflow-hidden rounded-3xl bg-surface-variant animate-pulse'
      role='status'
      aria-label='Loading featured deals...'
    >
      {/* The Pedie 2.0 Glass Content Card Skeleton */}
      <div className='absolute inset-y-0 left-0 flex items-center px-6 md:px-12'>
        <div className='w-full max-w-md md:max-w-xl rounded-3xl border border-border/50 bg-surface/50 p-6 md:p-8 shadow-2xl backdrop-blur-xl'>
          {/* Fake Badge */}
          <div className='mb-4 h-6 w-24 rounded-full bg-surface-variant/80' />

          {/* Fake Title (Two lines for organic text wrap) */}
          <div className='mb-3 h-10 w-4/5 rounded-xl bg-surface-variant/80 md:h-12 lg:h-14' />
          <div className='mb-5 h-10 w-3/5 rounded-xl bg-surface-variant/80 md:h-12 lg:h-14' />

          {/* Fake Subtitle */}
          <div className='mb-2 h-4 w-full rounded-md bg-surface-variant/80' />
          <div className='mb-8 h-4 w-4/5 rounded-md bg-surface-variant/80' />

          {/* Fake Button */}
          <div className='h-12 w-48 rounded-full bg-surface-variant/80 md:h-14 md:w-56' />
        </div>
      </div>

      {/* The "Dynamic Island" Nav Pill Skeleton */}
      <div className='absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center rounded-full border border-white/10 bg-black/10 px-3 py-1.5 shadow-xl backdrop-blur-md md:bottom-6 md:px-4 md:py-2.5 h-9 w-40 md:h-12 md:w-56' />
    </div>
  )
}
