import { getProductsForListing } from '@data/admin'
import { NewListingClient } from './client'

export default async function NewListingPage() {
  const products = await getProductsForListing()

  return (
    <div className='space-y-4'>
      <h2 className='text-xl font-semibold text-ink'>Create New Listing</h2>
      <div className='max-w-2xl rounded-lg border border-border bg-surface-variant p-6'>
        <NewListingClient products={products} />
      </div>
    </div>
  )
}
