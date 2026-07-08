import { CatalogGrid } from "@/app/(store)/_components/catalog-grid"
import { getStorefrontOffers } from "@data/offers"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Deals | Pedie",
  description: "Shop the best deals on refurbished electronics in Kenya.",
}

export default async function DealsPage() {
  const rows = await getStorefrontOffers({ isSale: true })

  return (
    <div className='w-full pedie-container py-8'>
      <div className='mb-8'>
        <h1 className='text-3xl md:text-4xl font-bold text-ink mb-2'>Deals</h1>
        <p className='text-ink-muted'>
          Sale items first, sorted by biggest savings.
        </p>
      </div>

      <CatalogGrid
        rows={rows}
        emptyTitle='No deals available right now'
        emptyDescription='Check back soon!'
      />
    </div>
  )
}
