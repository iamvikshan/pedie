import { Skeleton } from "@components/ui/skeleton"

export function HeroBannerSkeleton() {
  return (
    <output
      className='relative h-[340px] w-full overflow-hidden rounded-3xl md:h-[420px]'
      aria-label='Loading featured deals...'
    >
      {/* The banner plate. It used to be the `<output>` itself carrying
          `bg-muted animate-pulse`, which meant the pulse also faded the glass
          card and the nav pill stacked on top of it — chrome that is really
          there, not a placeholder. Pulling the plate out as its own layer lets
          it shimmer behind the composition instead of taking it along. */}
      <Skeleton className='absolute inset-0 rounded-3xl' />

      {/* The Pedie 2.0 glass content card */}
      <div className='absolute inset-y-0 left-0 flex items-center px-6 md:px-12'>
        <div className='w-full max-w-md rounded-3xl border border-border/50 bg-card/50 p-6 shadow-2xl backdrop-blur-xl md:max-w-xl md:p-8'>
          {/* Badge */}
          <Skeleton className='mb-4 h-6 w-24 rounded-full' />

          {/* Title, two lines so the wrap reads organically */}
          <Skeleton className='mb-3 h-10 w-4/5 rounded-xl md:h-12 lg:h-14' />
          <Skeleton className='mb-5 h-10 w-3/5 rounded-xl md:h-12 lg:h-14' />

          {/* Subtitle */}
          <Skeleton className='mb-2 h-4 w-full rounded-md' />
          <Skeleton className='mb-8 h-4 w-4/5 rounded-md' />

          {/* Button */}
          <Skeleton className='h-12 w-48 rounded-full md:h-14 md:w-56' />
        </div>
      </div>

      {/* The "dynamic island" nav pill */}
      <div className='absolute bottom-4 left-1/2 flex h-9 w-40 -translate-x-1/2 items-center rounded-full border border-white/10 bg-black/10 px-3 py-1.5 shadow-xl backdrop-blur-md md:bottom-6 md:h-12 md:w-56 md:px-4 md:py-2.5' />
    </output>
  )
}
