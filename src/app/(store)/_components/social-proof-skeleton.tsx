import { Skeleton } from "@components/ui/skeleton"

export function SocialProofSkeleton() {
  return (
    <output
      className='block w-full pedie-container py-12 md:py-16'
      aria-label='Loading reviews...'
    >
      {/* Header */}
      <div className='mb-10 flex flex-col items-center text-center'>
        <Skeleton className='mb-4 h-10 w-64 rounded-xl md:h-12 md:w-96' />
        <Skeleton className='h-6 w-80 rounded-md md:w-[500px]' />
      </div>

      {/* Grid/carousel */}
      <div className='flex gap-4 overflow-hidden pb-6 pt-2 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:pb-0'>
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className='flex w-[320px] shrink-0 flex-col justify-between rounded-3xl border border-border/50 bg-card p-8 shadow-sm md:w-auto'
          >
            <div className='flex flex-col gap-4'>
              <Skeleton className='h-5 w-24 rounded-md' />
              <Skeleton className='h-4 w-full rounded-md' />
              <Skeleton className='h-4 w-5/6 rounded-md' />
            </div>
            <div className='mt-8 flex items-center gap-3'>
              <Skeleton className='size-12 rounded-full' />
              <div className='flex flex-col gap-2'>
                <Skeleton className='h-4 w-32 rounded-md' />
                <Skeleton className='h-3 w-24 rounded-md' />
              </div>
            </div>
          </div>
        ))}
      </div>
    </output>
  )
}
