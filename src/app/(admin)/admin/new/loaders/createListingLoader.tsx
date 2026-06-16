import { createAdminClient } from '@lib/supabase/admin'
import { CreateListingClient } from './createListingClient'

export async function CreateListingLoader() {
  const supabase = createAdminClient()
  const { data: productsData } = await supabase
    .from('products')
    .select('id, name, brand_id, slug, brand:brands(slug)')
    .order('name')

  const products = (productsData ?? []).map(p => {
    const brandData = p.brand as unknown as
      | { slug: string }
      | { slug: string }[]
      | null
    const brandSlug = Array.isArray(brandData)
      ? (brandData[0]?.slug ?? '')
      : (brandData?.slug ?? '')
    return {
      id: p.id,
      name: p.name,
      brand_id: p.brand_id,
      product_slug: p.slug,
      brand_slug: brandSlug,
    }
  })

  return <CreateListingClient products={products} />
}
