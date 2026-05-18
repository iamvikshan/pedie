export function PopularCategoriesSkeleton() {
  return (
    <section
      className='w-full pedie-container'
      role='status'
      aria-label='Loading categories...'
    >
      {' '}
      {/* 1. THE HEADER ROW SKELETON */}
      <div className='mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between'>
        {/* Fake Title */}
        <div className='h-10 w-48 rounded-xl bg-surface-variant animate-pulse md:w-64' />

        {/* Fake Desktop "View All" Button */}
        <div className='hidden h-9 w-40 rounded-full bg-surface-variant animate-pulse md:block' />
      </div>
      {/* 2. THE TILE ROW SKELETON */}
      {/* We use overflow-hidden here because users don't need to scroll a skeleton, it just needs to fill the visible track */}
      <div className='flex gap-4 overflow-hidden pb-6 pt-2 md:gap-6'>
        {/* We render 6-8 fake categories to ensure it fills the edge of a desktop screen */}
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className='flex w-[100px] shrink-0 flex-col items-center gap-3 md:w-[130px]'
          >
            {/* Fake Category Squircle (Pedie 2.0 Shape) */}
            <div className='aspect-square w-full rounded-3xl bg-surface-variant animate-pulse' />

            {/* Fake Category Name */}
            <div className='h-4 w-16 rounded-md bg-surface-variant animate-pulse md:w-20' />
          </div>
        ))}
      </div>
      {/* 3. MOBILE ACTION SKELETON */}
      {/* Takes up the exact h-11 height of the real mobile button */}
      <div className='mt-2 flex h-11 w-full rounded-full border-2 border-border/50 bg-surface-variant/50 animate-pulse md:hidden' />
    </section>
  )
}
