import { getAdminCategories } from '@data/admin'
import { getBrands } from '@lib/data/brands'
import { NewProductClient } from './client'

export default async function NewProductPage() {
  const [brands, categoriesRaw] = await Promise.all([
    getBrands(),
    getAdminCategories(),
  ])

  const categories = categoriesRaw.map(c => ({
    id: c.id as string,
    name: c.name as string,
    slug: c.slug as string,
  }))

  return (
    <div className='space-y-4'>
      <h2 className='text-xl font-semibold text-ink'>Create New Product</h2>
      <div className='max-w-2xl rounded-lg border border-border bg-surface-variant p-6'>
        <NewProductClient brands={brands} categories={categories} />
      </div>
    </div>
  )
}
