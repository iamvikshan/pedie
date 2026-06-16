import { getCategories } from '@data/categories'
import { CreateCategoryClient } from './createCategoryClient'

export async function CreateCategoryLoader() {
  const categories = await getCategories()
  return <CreateCategoryClient categories={categories} />
}
