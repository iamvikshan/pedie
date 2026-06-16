'use client'

import { useRouter } from 'next/navigation'
import { useToastStore } from '@/store/toastStore'
import { ProductForm } from '@components/admin/productForm'
import type { Brand, Category } from '@app-types/product'
import type { ProductDataForm } from '@app-types/ui/components'

type CreateProductClientProps = {
  brands: Brand[]
  categories: Pick<Category, 'id' | 'name' | 'slug'>[]
}

export function CreateProductClient({
  brands,
  categories,
}: CreateProductClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)

  const handleFormSubmit = async (formData: ProductDataForm) => {
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    })

    if (!res.ok) {
      let message = 'Failed to create product'
      try {
        const err = (await res.json()) as { error?: string }
        message = err.error ?? message
      } catch {}
      throw new Error(message)
    }

    addToast({
      title: 'Product Created',
      description: 'The product was successfully added to the catalog.',
      type: 'success',
    })

    router.push('/admin/products')
    router.refresh()
  }

  return (
    <ProductForm
      mode='create'
      brands={brands}
      categories={categories}
      onSubmit={handleFormSubmit}
    />
  )
}
