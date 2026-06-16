'use client'

import { useRouter } from 'next/navigation'
import { useToastStore } from '@/store/toastStore'
import { ListingForm } from '@components/admin/listingForm'
import type { ListingDataForm } from '@app-types/ui/components'

type CreateListingClientProps = {
  products: {
    id: string
    name: string
    brand_id: string
    product_slug?: string
    brand_slug?: string
  }[]
}

export function CreateListingClient({ products }: CreateListingClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)

  const handleFormSubmit = async (formData: ListingDataForm) => {
    const res = await fetch('/api/admin/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    })

    if (!res.ok) {
      let message = 'Failed to create listing'
      try {
        const err = (await res.json()) as { error?: string }
        message = err.error ?? message
      } catch {}
      throw new Error(message)
    }

    addToast({
      title: 'Listing Created',
      description: 'The listing was successfully created.',
      type: 'success',
    })

    router.push('/admin/listings')
    router.refresh()
  }

  return (
    <ListingForm
      mode='create'
      products={products}
      onSubmit={handleFormSubmit}
    />
  )
}
