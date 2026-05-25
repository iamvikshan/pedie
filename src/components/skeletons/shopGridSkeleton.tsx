import { ProductCardSkeleton } from './productCardSkeleton'

export function CatalogGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className='w-full'>
      <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6'>
        {Array.from({ length: count }).map((_, i) => (
          <ProductCardSkeleton key={`skeleton-${i}`} />
        ))}
      </div>
    </div>
  )
}
