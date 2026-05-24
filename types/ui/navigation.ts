import type { CategoryWithChildren, Brand } from '../product'

export interface MegaMenuProps {
  categories: CategoryWithChildren[]
  brands: Brand[]
}

export interface MobileDrawerProps {
  isOpen: boolean
  onClose: () => void
  categories: CategoryWithChildren[]
  brands: Brand[]
}

export interface MobileMenuState {
  isOpen: boolean
  openMenu: () => void
  closeMenu: () => void
}

export interface SearchBarProps {
  placeholder?: string
}

export interface Suggestion {
  id: string
  name: string
  type: 'product' | 'brand' | 'category'
  slug: string
}

export interface BreadcrumbSegment {
  label: string
  href?: string
}

export interface CollectionPageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ [key: string]: string | undefined }>
}

export interface ProductPageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ sku?: string }>
}

export interface ShopPageProps {
  searchParams: Promise<{ [key: string]: string | undefined }>
}

export interface SearchPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}
