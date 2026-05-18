import {
  getTopLevelCategories,
  getHeaderNavigationTree,
} from '@lib/data/categories'
import { CategoryNav } from './categoryNav'
import { JSX } from 'react'

export async function CategoryNavServer(): Promise<JSX.Element> {
  // Parallel fetch for maximum performance
  const [categories, categoryTree] = await Promise.all([
    getTopLevelCategories(),
    getHeaderNavigationTree(),
  ])

  return <CategoryNav categories={categories} categoryTree={categoryTree} />
}
