import { Skeleton } from "@components/ui/skeleton"

export function PopularCategoriesSkeleton() {
  return (
    <output
      className='block w-full pedie-container'
      aria-label='Loading categories...'
    >
      {/* Header row */}
      <div className='mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between'>
        <Skeleton className='h-10 w-48 rounded-xl md:w-64' />
        <Skeleton className='hidden h-9 w-40 rounded-full md:block' />
      </div>

      {/* Tile row */}
      <div className='flex gap-4 overflow-hidden pb-6 pt-2 md:gap-6'>
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className='flex w-[100px] shrink-0 flex-col items-center gap-3 md:w-[130px]'
          >
            <Skeleton className='aspect-square w-full rounded-3xl' />
            <Skeleton className='h-4 w-16 rounded-md md:w-20' />
          </div>
        ))}
      </div>

      {/* Mobile action */}
      <Skeleton className='mt-2 h-11 w-full rounded-full md:hidden' />
    </output>
  )
}
