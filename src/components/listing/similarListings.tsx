import type { ListingWithProduct } from '@app-types/product'
import { ListingCard } from '@/components/catalog/listingCard'

interface SimilarListingsProps {
  listings: ListingWithProduct[]
}

export function SimilarListings({ listings }: SimilarListingsProps) {
  if (!listings || listings.length === 0) return null

  return (
    <div className='flex flex-col gap-6 md:gap-8'>
      <h2 className='text-2xl font-extrabold tracking-tight text-ink md:text-3xl'>
        Similar Products
      </h2>
      <div className='grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4'>
        {listings.map(listing => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </div>
    </div>
  )
}
