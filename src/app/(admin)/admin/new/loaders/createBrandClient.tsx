'use client'

import { useRouter } from 'next/navigation'
import { useToastStore } from '@/store/toastStore'
import { BrandForm } from '@components/admin/brandForm'
import type { BrandDataForm } from '@app-types/ui/components'

export function CreateBrandClient() {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)

  const handleFormSubmit = async (formData: BrandDataForm) => {
    const res = await fetch('/api/admin/brands', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    })

    if (!res.ok) {
      let message = 'Failed to create brand'
      try {
        const err = (await res.json()) as { error?: string }
        message = err.error ?? message
      } catch {}
      throw new Error(message)
    }

    addToast({
      title: 'Brand Created',
      description: 'The brand was successfully created.',
      type: 'success',
    })

    router.push('/admin/brands')
    router.refresh()
  }

  return <BrandForm mode='create' onSubmit={handleFormSubmit} />
}
