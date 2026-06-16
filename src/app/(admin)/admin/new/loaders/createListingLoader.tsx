import { getProductsForListing } from '@data/admin/inventory'
import { CreateListingClient } from './createListingClient'

export async function CreateListingLoader() {
  const products = await getProductsForListing()
  return <CreateListingClient products={products} />
}
