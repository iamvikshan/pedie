import { getStorefrontCategories } from "@lib/data/categories"
import { getTopHeaderBrands } from "@lib/data/brands"
import { MobileMenuRoot } from "./mobile-menu-controller"
import { JSX } from "react"

export async function MobileMenuServer(): Promise<JSX.Element> {
  const [categories, brands] = await Promise.all([
    getStorefrontCategories(),
    getTopHeaderBrands(),
  ])

  return <MobileMenuRoot categories={categories} brands={brands} />
}
