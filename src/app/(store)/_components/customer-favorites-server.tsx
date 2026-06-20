import { CustomerFavorites } from "@/app/(store)/_components/customer-favorites"
import { getProductFamilies } from "@data/products"

export async function CustomerFavoritesServer() {
  const families = await getProductFamilies(12)
  return <CustomerFavorites families={families} />
}
