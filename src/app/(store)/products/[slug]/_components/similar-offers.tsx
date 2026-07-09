import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import { Section } from "@/app/(store)/_components/section"
import type { PublicVwStorefrontOfferGridRow } from "@schemas/supazod"

export type SimilarOffersProps = {
  offers: PublicVwStorefrontOfferGridRow[]
}

export function SimilarOffers({ offers }: SimilarOffersProps) {
  if (offers.length === 0) return null

  return (
    <Section title='Similar Products'>
      <CatalogCarousel rows={offers} />
    </Section>
  )
}
