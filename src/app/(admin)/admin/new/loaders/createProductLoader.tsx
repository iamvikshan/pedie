import { getBrands } from '@data/brands'
import { getCategories } from '@data/categories'
import { CreateProductClient } from './createProductClient'

export async function CreateProductLoader() {
  const [brands, categories] = await Promise.all([getBrands(), getCategories()])

  const mappedCategories = categories.map(cat => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
  }))

  return <CreateProductClient brands={brands} categories={mappedCategories} />
}
