import type { SimilarListingsProps } from "@app-types/ui/components"
import { CatalogCarousel } from "@/app/(store)/_components/catalog-carousel"
import { Section } from "@/app/(store)/_components/section"

export function SimilarListings({ listings }: SimilarListingsProps) {
  if (!listings || listings.length === 0) return null

  return (
    <Section title='Similar Products'>
      <CatalogCarousel items={listings} />
    </Section>
  )
}
