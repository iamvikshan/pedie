import type { ProductFamily } from '@app-types/product'
import { EmptyState } from '@components/ui/emptyState'
import { ListingFamilyCard } from '@/components/catalog/listingFamilyCard'
import { TbSearch } from 'react-icons/tb'

interface ProductGridProps {
  families: ProductFamily[]
}

export function ProductGrid({ families }: ProductGridProps) {
  if (families.length === 0) {
    return (
      <EmptyState
        icon={TbSearch}
        title='No products found'
        description="We couldn't find any products in this category. Try adjusting or clearing some filters to see more results."
      />
    )
  }

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'>
      {families.map(family => (
        <ListingFamilyCard key={family.product.id} family={family} />
      ))}
    </div>
  )
}
