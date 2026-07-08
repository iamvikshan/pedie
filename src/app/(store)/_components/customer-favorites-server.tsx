import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import { getStorefrontOffers } from "@data/offers"
import { Section } from "@/app/(store)/_components/section"
import { TbHeart } from "react-icons/tb"

export async function CustomerFavoritesServer() {
  const rows = await getStorefrontOffers({ limit: 8 })

  if (rows.length === 0) return null

  const TitleUI = (
    <span className='flex items-center gap-2'>
      <TbHeart className='h-8 w-8 text-primary' aria-hidden='true' />
      Customer Favorites
    </span>
  )

  return (
    <Section title={TitleUI} actionLink='/shop'>
      <CatalogCarousel rows={rows} />
    </Section>
  )
}
