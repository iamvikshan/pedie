import { ProductCardSkeleton } from '@/components/skeletons/productCardSkeleton'
export function ProductCarouselSkeleton() {
  return (
    <section
      className='w-full pedie-container py-12 md:py-16'
      role='status'
      aria-label='Loading products...'
    >
      {' '}
      {/* Header Skeleton */}
      <div className='mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4'>
        <div className='space-y-3'>
          <div className='h-10 w-64 rounded-xl bg-surface-variant animate-pulse' />
          <div className='hidden h-5 w-96 rounded-md bg-surface-variant animate-pulse md:block' />
        </div>
        <div className='h-10 w-32 rounded-full bg-surface-variant animate-pulse' />
      </div>
      {/* Cards Grid/Carousel */}
      <div className='-mx-6 flex gap-4 overflow-hidden px-6 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:px-0'>
        {/* We render 4 skeletons. On mobile, they sit in a row and get clipped. On desktop, they fill the grid. */}
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className={`w-[280px] shrink-0 md:w-auto ${i > 1 ? 'hidden md:block' : ''}`}
          >
            <ProductCardSkeleton />
          </div>
        ))}
      </div>
    </section>
  )
}
