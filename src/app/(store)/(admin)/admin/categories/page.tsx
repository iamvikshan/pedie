import { getAdminCategories } from '@data/admin'
import { CategoriesClient } from './client'

export default async function AdminCategoriesPage() {
  const categories = await getAdminCategories()

  return (
    <div className='space-y-4'>
      <h2 className='text-xl font-semibold text-ink'>Categories</h2>
      <CategoriesClient categories={categories} />
    </div>
  )
}
