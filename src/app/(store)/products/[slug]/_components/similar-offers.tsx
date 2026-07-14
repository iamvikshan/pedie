import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import { Section } from "@/app/(store)/_components/section"
import type { PublicVwStorefrontPlpRow } from "@schemas/supazod"

export type SimilarOffersProps = {
  offers: PublicVwStorefrontPlpRow[]
}

export function SimilarOffers({ offers }: SimilarOffersProps) {
  if (offers.length === 0) return null

  return (
    <Section title='Similar Products'>
      <CatalogCarousel rows={offers} />
    </Section>
  )
}
