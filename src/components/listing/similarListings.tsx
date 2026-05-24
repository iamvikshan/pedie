import type { SimilarListingsProps } from '@app-types/ui/components'
import { CatalogCarousel } from '@/components/catalog/catalogCarousel'
import { Section } from '@components/ui/section'

export function SimilarListings({ listings }: SimilarListingsProps) {
  if (!listings || listings.length === 0) return null

  return (
    <Section title='Similar Products'>
      <CatalogCarousel items={listings} />
    </Section>
  )
}
