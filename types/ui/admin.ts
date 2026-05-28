import type { Database } from '../database'
import type { Category, Brand } from '../product'
import type { ProductDataForm } from './components'

// Data Table Row Shapes for Column Definitions
export interface CategoryRow {
  id: string
  name: string
  slug: string
  sort_order: number | null
  parent_id: string | null
  [key: string]: unknown
}

export interface CustomerRow {
  id: string
  email: string | null
  first_name: string | null
  last_name: string | null
  role: Database['public']['Enums']['user_role']
  created_at: string | null
  [key: string]: unknown
}

export interface ListingRow {
  id: string
  sku: string
  product_id: string
  product: { name: string; brand: { name: string; slug: string } | null } | null
  condition: string
  price_kes: number
  status: string
  created_at: string | null
  [key: string]: unknown
}

export interface SubscriberRow {
  id: string
  email: string
  subscribed_at: string | null
  [key: string]: unknown
}

export interface OrderRow {
  id: string
  user_id: string
  profile: { first_name: string | null; last_name: string | null } | null
  status: string | null
  payment_method: string | null
  total_kes: number
  created_at: string | null
  [key: string]: unknown
}

export interface ProductRow {
  id: string
  name: string
  brand: { name: string } | null
  slug: string
  category: { name: string } | null
  created_at: string | null
  [key: string]: unknown
}

export interface ReviewRow {
  id: string
  product: { brand: { name: string } | null; name: string } | null
  profile: { first_name: string | null; last_name: string | null } | null
  rating: number
  title: string | null
  created_at: string | null
  [key: string]: unknown
}

// Admin Filters
export interface AdminCustomerFilters {
  search?: string
  role?: Database['public']['Enums']['user_role']
}

export interface AdminReviewFilters {
  rating?: number
  verifiedOnly?: boolean
  search?: string
}

export interface AdminListingFilters {
  productId?: string
  condition?: Database['public']['Enums']['condition_grade']
  status?: Database['public']['Enums']['listing_status']
  search?: string
}

export interface AdminProductFilters {
  brandId?: string
  categoryId?: string
  search?: string
}

export interface AdminOrderFilters {
  status?: Database['public']['Enums']['order_status']
  paymentMethod?: Database['public']['Enums']['payment_method']
  search?: string
}

// Dashboard & Analytics
export interface AdminDashboardStats {
  revenueKes: number
  revenueChangePct: number
  ordersCount: number
  ordersChangePct: number
  activeListingsCount: number
  activeListingsChangePct: number
  conversionRate: number
  conversionChangePct: number
}

export interface RevenueDataPoint {
  date: string
  revenue: number
  orders: number
}

export interface AdminPaginatedResult<T> {
  data: T[]
  total: number
  page: number
  perPage: number
  totalPages: number
}

// Price Competitor Comparison
export interface CompetitorEntry {
  competitor: string
  price: number
  url?: string
}

export interface ProductComparison {
  productId: string
  productName: string
  pediePrice: number
  competitors: CompetitorEntry[]
}

export interface CategoriesClientProps {
  categories: CategoryRow[]
}

export interface EditListingClientProps {
  listing: Database['public']['Tables']['listings']['Row']
  products: Array<{ id: string; name: string; brand_id: string }>
}

export interface NewListingClientProps {
  products: Array<{ id: string; name: string; brand_id: string }>
}

export interface EditProductClientProps {
  product: ProductDataForm & { id: string }
  brands: Brand[]
  categories: Pick<Category, 'id' | 'name' | 'slug'>[]
}

export interface NewProductClientProps {
  brands: Brand[]
  categories: Pick<Category, 'id' | 'name' | 'slug'>[]
}
