import type { CategoryWithChildren, Brand } from '../product'

export type MegaMenuProps = {
  categories: CategoryWithChildren[]
  brands: Brand[]
}

export type MobileDrawerProps = {
  isOpen: boolean
  onClose: () => void
  categories: CategoryWithChildren[]
  brands: Brand[]
}

export type MobileMenuState = {
  isOpen: boolean
  openMenu: () => void
  closeMenu: () => void
}

export type SearchBarProps = {
  placeholder?: string
}

export type Suggestion = {
  id: string
  name: string
  type: 'product' | 'brand' | 'category'
  slug: string
}

export type BreadcrumbSegment = {
  label: string
  href?: string
}

export type CollectionPageProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | undefined>>
}

export type ProductPageProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ sku?: string }>
}

export type ShopPageProps = {
  searchParams: Promise<Record<string, string | undefined>>
}

export type SearchPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}
