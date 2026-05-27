'use client'

import { ListingForm } from '@components/admin/listingForm'
import { useRouter } from 'next/navigation'

import type { EditListingClientProps } from '@app-types/ui/admin'

export function EditListingClient({
  listing,
  products,
}: EditListingClientProps) {
  const router = useRouter()

  const handleSubmit = async (data: Record<string, unknown>) => {
    const res = await fetch(`/api/admin/listings/${listing.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      let message = 'Failed to update listing'
      const text = await res.text()
      try {
        const parsed = JSON.parse(text)
        message = parsed.error || message
      } catch {
        message = text || message
      }
      throw new Error(message)
    }

    router.push('/admin/listings')
    router.refresh()
  }

  return (
    <ListingForm
      initialData={listing}
      products={products}
      onSubmit={handleSubmit}
    />
  )
}
