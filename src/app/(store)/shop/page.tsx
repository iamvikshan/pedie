import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import { CatalogGrid } from "@/app/(store)/_components/catalog-grid"
import { getStorefrontOffers } from "@data/offers"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Shop All Products | Pedie",
  description:
    "Browse all refurbished electronics at Pedie — phones, laptops, tablets and more with warranty.",
}

export default async function ShopPage() {
  const rows = await getStorefrontOffers()

  return (
    <div className='w-full pedie-container py-8'>
      <Breadcrumbs segments={[]} />

      <div className='mb-8 mt-4'>
        <h1 className='text-3xl md:text-4xl font-bold text-ink mb-2'>
          Shop All
        </h1>
        <p className='text-ink-muted'>
          Browse our collection of pristine refurbished electronics.
        </p>
      </div>

      <CatalogGrid rows={rows} />
    </div>
  )
}
