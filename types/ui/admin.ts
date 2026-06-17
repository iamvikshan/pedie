import { z } from 'zod'
import type { Database } from '../database'
import type { Category, Brand } from '../product'
import type { ProductDataForm } from './components'
import { adminOrderRowSchema } from '../schemas'

// Data Table Row Shapes for Column Definitions
export type CategoryRow = {
  id: string
  name: string
  slug: string
  sort_order: number | null
  parent_id: string | null
  [key: string]: unknown
}

export type CustomerRow = {
  id: string
  email: string | null
  first_name: string | null
  last_name: string | null
  role: Database['public']['Enums']['user_role']
  created_at: string | null
  [key: string]: unknown
}

export type ListingRow = Pick<
  Database['public']['Views']['vw_admin_listings_grid']['Row'],
  | 'id'
  | 'sku'
  | 'product_name'
  | 'product_image'
  | 'product_slug'
  | 'condition'
  | 'color'
  | 'color_family'
  | 'storage'
  | 'retail_price'
  | 'landed_cost'
  | 'gross_margin_pct'
  | 'status'
  | 'images'
  | 'created_at'
> & { brand_name?: string | null }

export type SubscriberRow =
  Database['public']['Tables']['newsletter_subscribers']['Row']

export type OrderRow = z.infer<typeof adminOrderRowSchema>

export type ProductRow =
  Database['public']['Views']['vw_admin_products_grid']['Row']

export type ReviewRow = {
  id: string
  product: { brand: { name: string } | null; name: string } | null
  profile: { first_name: string | null; last_name: string | null } | null
  rating: number
  title: string | null
  created_at: string | null
  [key: string]: unknown
}

// Admin Filters
export type AdminCustomerFilters = {
  search?: string | undefined
  role?: Database['public']['Enums']['user_role'] | undefined
  page?: number | undefined
  limit?: number | undefined
}

export type AdminReviewFilters = {
  rating?: number | undefined
  verifiedOnly?: boolean | undefined
  search?: string | undefined
  page?: number | undefined
  limit?: number | undefined
}

export type AdminListingFilters = {
  productId?: string | undefined
  condition?: Database['public']['Enums']['condition_grade'] | undefined
  status?: Database['public']['Enums']['listing_status'] | undefined
  search?: string | undefined
  page?: number | undefined
  limit?: number | undefined
}

export type AdminProductFilters = {
  brandId?: string | undefined
  categoryId?: string | undefined
  search?: string | undefined
  page?: number | undefined
  limit?: number | undefined
}

export type AdminOrderFilters = {
  status?: Database['public']['Enums']['order_status'] | undefined
  paymentMethod?: Database['public']['Enums']['payment_method'] | undefined
  search?: string | undefined
  page?: number | undefined
  limit?: number | undefined
}

// Dashboard & Analytics
export type AdminDashboardStats = {
  revenueKes: number
  revenueChangePct: number
  ordersCount: number
  ordersChangePct: number
  activeListingsCount: number
  activeListingsChangePct: number
  conversionRate: number
  conversionChangePct: number
}

export type RevenueDataPoint = {
  date: string
  revenue: number
  orders: number
}

export type AdminPaginatedResult<T> = {
  data: T[]
  total: number
  page: number
  perPage: number
  totalPages: number
}

// Price Competitor Comparison
export type CompetitorEntry = {
  competitor: string
  price: number
  url?: string
}

export type ProductComparison = {
  productId: string
  productName: string
  pediePrice: number
  competitors: CompetitorEntry[]
}

export type CategoriesClientProps = {
  categories: CategoryRow[]
}

export type EditListingClientProps = {
  listing: Database['public']['Tables']['listings']['Row']
  products: { id: string; name: string; brand_id: string }[]
}

export type NewListingClientProps = {
  products: { id: string; name: string; brand_id: string }[]
}

export type EditProductClientProps = {
  product: ProductDataForm & { id: string }
  brands: Brand[]
  categories: Pick<Category, 'id' | 'name' | 'slug'>[]
}

export type NewProductClientProps = {
  brands: Brand[]
  categories: Pick<Category, 'id' | 'name' | 'slug'>[]
}
