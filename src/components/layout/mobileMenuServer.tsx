import { getHeaderNavigationTree } from '@lib/data/categories'
import { getTopHeaderBrands } from '@lib/data/brands'
import { MobileMenuRoot } from './mobileMenuController'
import { JSX } from 'react'

export async function MobileMenuServer(): Promise<JSX.Element> {
  const [categoryTree, brands] = await Promise.all([
    getHeaderNavigationTree(),
    getTopHeaderBrands(),
  ])

  return <MobileMenuRoot categoryTree={categoryTree} brands={brands} />
}
