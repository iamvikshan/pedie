import { getStorefrontCategories } from "@lib/data/categories"
import { CategoryNav } from "./category-nav"
import { JSX } from "react"

export async function CategoryNavServer(): Promise<JSX.Element> {
  const categories = await getStorefrontCategories()
  return <CategoryNav categories={categories} />
}
