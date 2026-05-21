import type { ListingWithProduct } from '@app-types/product'
import { EmptyState } from '@components/ui/emptyState'
import { ListingCard } from '@/components/catalog/listingCard'
import { TbSearch } from 'react-icons/tb'

interface ListingGridProps {
  listings: ListingWithProduct[]
}

export function ListingGrid({ listings }: ListingGridProps) {
  if (listings.length === 0) {
    return (
      <EmptyState
        icon={TbSearch}
        title='No listings found'
        description="We couldn't find any specific inventory matching your current filters. Try adjusting your search."
      />
    )
  }

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'>
      {listings.map(listing => (
        <ListingCard key={listing.id} listing={listing} />
      ))}
    </div>
  )
}
