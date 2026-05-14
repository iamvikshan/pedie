import { ProductFamilyCardSkeleton } from '@components/skeletons/productFamilyCardSkeleton'

export function CustomerFavoritesSkeleton() {
  return (
    <section className='py-16 w-full pedie-container'>
      <div className='flex items-center gap-4 mb-8 animate-pulse'>
        <div className='h-8 w-56 rounded bg-surface-variant' />
        <div className='h-5 w-20 rounded bg-surface-variant' />
      </div>
      <div className='flex overflow-x-auto gap-6 pb-8 hide-scrollbar'>
        {[1, 2, 3, 4].map(i => (
          <div key={i} className='min-w-[180px] max-w-[200px]'>
            <ProductFamilyCardSkeleton />
          </div>
        ))}
      </div>
    </section>
  )
}
