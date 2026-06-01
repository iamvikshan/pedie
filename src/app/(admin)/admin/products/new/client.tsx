'use client'

import { ProductForm } from '@components/admin/productForm'
import { useRouter } from 'next/navigation'

import type { NewProductClientProps } from '@app-types/ui/admin'

export function NewProductClient({
  brands,
  categories,
}: NewProductClientProps) {
  const router = useRouter()

  const handleSubmit = async (data: Record<string, unknown>) => {
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      let message = 'Failed to create product'
      try {
        const err = await res.json()
        message = err.error || 'Failed to create product'
      } catch {
        // Response was not JSON
      }
      throw new Error(message)
    }

    router.push('/admin/products')
  }

  return (
    <ProductForm
      brands={brands}
      categories={categories}
      onSubmit={handleSubmit}
    />
  )
}
