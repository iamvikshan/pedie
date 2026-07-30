import { Skeleton } from "@components/ui/skeleton"
import { ProductCardSkeleton } from "@/app/(store)/_components/product-card-skeleton"

export function ProductCarouselSkeleton() {
  return (
    <output
      className='block w-full pedie-container py-12 md:py-16'
      aria-label='Loading products...'
    >
      {/* Header */}
      <div className='mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end'>
        <div className='space-y-3'>
          <Skeleton className='h-10 w-64 rounded-xl' />
          <Skeleton className='hidden h-5 w-96 rounded-md md:block' />
        </div>
        <Skeleton className='h-10 w-32 rounded-full' />
      </div>

      {/* Cards Grid/Carousel */}
      <div className='-mx-6 flex gap-4 overflow-hidden px-6 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:px-0'>
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className={`w-[280px] shrink-0 md:w-auto ${i > 1 ? "hidden md:block" : ""}`}
          >
            <ProductCardSkeleton />
          </div>
        ))}
      </div>
    </output>
  )
}
