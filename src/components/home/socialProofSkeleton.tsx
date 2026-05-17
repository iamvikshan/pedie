export function SocialProofSkeleton() {
  return (
    <section className='w-full pedie-container py-12 md:py-16'>
      <div className='mb-8 flex flex-col items-center text-center'>
        <div className='mb-4 h-10 w-64 animate-pulse rounded-full bg-surface-variant' />
        <div className='h-5 w-48 animate-pulse rounded-full bg-surface-variant' />
      </div>

      <div className='flex gap-4 overflow-x-auto pb-6 hide-scrollbar md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:pb-0'>
        {[1, 2, 3].map(i => (
          <div
            key={i}
            className='flex w-[300px] shrink-0 flex-col justify-between rounded-3xl border border-border/50 bg-surface-variant/30 p-8 md:w-auto'
          >
            <div className='space-y-4'>
              <div className='flex gap-1'>
                {[1, 2, 3, 4, 5].map(star => (
                  <div
                    key={star}
                    className='h-5 w-5 animate-pulse rounded-full bg-surface-variant'
                  />
                ))}
              </div>
              <div className='space-y-2'>
                <div className='h-4 w-full animate-pulse rounded-full bg-surface-variant' />
                <div className='h-4 w-[90%] animate-pulse rounded-full bg-surface-variant' />
                <div className='h-4 w-[60%] animate-pulse rounded-full bg-surface-variant' />
              </div>
            </div>
            <div className='mt-8 flex items-center gap-3'>
              <div className='h-10 w-10 animate-pulse rounded-full bg-surface-variant' />
              <div className='space-y-2'>
                <div className='h-3 w-24 animate-pulse rounded-full bg-surface-variant' />
                <div className='h-2 w-16 animate-pulse rounded-full bg-surface-variant' />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
