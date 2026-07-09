// @deprecated - Defer to Phase 5 (EverShop 1:1 Port)
import type {
  PublicCategoriesRow,
  PublicConditionGrade,
  PublicOrderStatus,
  PublicUserRole,
} from "@schemas/supazod"

export type PaymentMethod = "mpesa" | "paypal"
export type SubscriberRow = Record<string, unknown>

// Admin Filters
export type AdminCustomerFilters = {
  search?: string | undefined
  role?: PublicUserRole | undefined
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
  condition?: PublicConditionGrade | undefined
  status?: string | undefined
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
  status?: PublicOrderStatus | undefined
  paymentMethod?: PaymentMethod | undefined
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
  categories: PublicCategoriesRow[]
}
