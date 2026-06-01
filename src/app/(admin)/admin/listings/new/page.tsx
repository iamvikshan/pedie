import { getProductsForListing } from '@/lib/data/admin/inventory'
import { createAdminClient } from '@/lib/supabase/admin'
import { SourcingDashboard } from './client'

export default async function SourcingPage() {
  const rawProducts = await getProductsForListing()
  const supabase = createAdminClient()

  const { data: productsWithBrands } = await supabase
    .from('products')
    .select('id, name, slug, brand:brands(slug)')
    .in(
      'id',
      rawProducts.map(p => p.id)
    )

  const activeProducts =
    productsWithBrands?.map(p => ({
      id: p.id,
      name: p.name,
      product_slug: p.slug,
      brand_slug:
        (Array.isArray(p.brand) ? p.brand[0]?.slug : p.brand?.slug) || '',
    })) || []

  return <SourcingDashboard activeProducts={activeProducts} />
}
