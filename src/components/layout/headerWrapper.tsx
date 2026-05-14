// src/components/layout/headerWrapper.tsx
import {
  getTopLevelCategories,
  getHeaderNavigationTree,
} from '@lib/data/categories'
import { getTopHeaderBrands } from '@lib/data/brands'
import { Header } from './header'

export async function HeaderWrapper() {
  const [topCategories, headerTree, brands] = await Promise.all([
    getTopLevelCategories(),
    getHeaderNavigationTree(),
    getTopHeaderBrands(),
  ])

  return (
    <Header
      categories={topCategories}
      categoryTree={headerTree} // Passes the lightweight, pre-sliced tree!
      brands={brands}
    />
  )
}
