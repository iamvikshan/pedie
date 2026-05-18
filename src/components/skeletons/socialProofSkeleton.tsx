export function SocialProofSkeleton() {
  return (
    <section
      className='w-full pedie-container py-12 md:py-16'
      role='status'
      aria-label='Loading reviews...'
    >
      {/* 1. Header Skeleton */}
      <div className='mb-10 flex flex-col items-center text-center'>
        <div className='mb-4 h-10 w-64 rounded-xl bg-surface-variant animate-pulse md:w-96 md:h-12' />
        <div className='h-6 w-80 rounded-md bg-surface-variant animate-pulse md:w-[500px]' />
      </div>

      {/* 2. Grid/Carousel Skeleton */}
      {/* Overflow-hidden prevents actual scrolling while letting cards bleed off the edge on mobile */}
      <div className='flex gap-4 overflow-hidden pb-6 pt-2 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:pb-0'>
        {[...Array(3)].map((_, i) => (
          <div
            key={i}
            className='flex w-[320px] shrink-0 flex-col justify-between rounded-3xl border border-border/50 bg-surface p-8 shadow-sm md:w-auto'
          >
            <div>
              {/* Fake Stars */}
              <div className='mb-6 h-5 w-32 rounded-md bg-surface-variant animate-pulse' />

              {/* Fake Review Text (Organic staggered lengths) */}
              <div className='space-y-3'>
                <div className='h-4 w-full rounded-md bg-surface-variant animate-pulse' />
                <div className='h-4 w-full rounded-md bg-surface-variant animate-pulse' />
                <div className='h-4 w-4/5 rounded-md bg-surface-variant animate-pulse' />
              </div>
            </div>

            {/* Fake Footer / User Info */}
            <div className='mt-8 flex items-center gap-4 border-t border-border/50 pt-6'>
              {/* Fake Avatar */}
              <div className='h-12 w-12 shrink-0 rounded-full bg-surface-variant animate-pulse' />

              {/* Fake Name and Meta */}
              <div className='flex flex-col gap-2'>
                <div className='h-4 w-24 rounded-md bg-surface-variant animate-pulse' />
                <div className='h-3 w-40 rounded-md bg-surface-variant animate-pulse' />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
