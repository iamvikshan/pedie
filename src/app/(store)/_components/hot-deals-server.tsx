import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import { getStorefrontOffers } from "@data/offers"
import { Section } from "@/app/(store)/_components/section"
import { TbFlame } from "react-icons/tb"

export async function HotDealsServer() {
  const rows = await getStorefrontOffers({ discount_pct_gt: 0, limit: 8 })

  if (rows.length === 0) return null

  const TitleUI = (
    <span className='flex items-center gap-2'>
      <TbFlame className='h-8 w-8 text-error' aria-hidden='true' />
      Hot Deals
    </span>
  )

  return (
    <Section title={TitleUI} actionLink='/deals'>
      <CatalogCarousel rows={rows} />
    </Section>
  )
}
