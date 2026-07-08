import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import { Section } from "@/app/(store)/_components/section"
import type { PublicVwStorefrontOfferGridRow } from "@app-types/supazod"

export type SimilarListingsProps = {
  listings: PublicVwStorefrontOfferGridRow[]
}

export function SimilarListings({ listings }: SimilarListingsProps) {
  if (!listings || listings.length === 0) return null

  return (
    <Section title='Similar Products'>
      <CatalogCarousel rows={listings} />
    </Section>
  )
}
