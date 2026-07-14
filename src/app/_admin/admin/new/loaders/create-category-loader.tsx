import { getCategories } from "@data/categories"
import { CreateCategoryClient } from "./create-category-client"

export async function CreateCategoryLoader() {
  const categories = await getCategories()
  return <CreateCategoryClient categories={categories} />
}
