import { getListingBySku } from '@data/listings'
import { notFound, permanentRedirect } from 'next/navigation'

interface PageProps {
  params: Promise<{ sku: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { sku } = await params
  return {
    title: `Listing ${sku} | Pedie`,
    robots: { index: false, follow: true },
  }
}

export default async function ListingPage({ params }: PageProps) {
  const { sku } = await params
  const listing = await getListingBySku(sku)

  if (!listing || !listing.product) {
    return notFound()
  }

  permanentRedirect(`/products/${listing.product.slug}?sku=${listing.sku}`)
}
