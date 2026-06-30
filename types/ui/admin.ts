// @deprecated - Defer to Phase 5 (EverShop 1:1 Port)
import { z } from "zod"
import type { OrderStatus, PaymentMethod, Subscriber, UserRole } from "../crm"
import type {
  Brand,
  Category,
  ConditionGrade,
  ListingRow,
  ListingStatus,
} from "../inventory"
import {
  publicVwAdminListingsGridRowSchema,
  publicVwAdminProductsGridRowSchema,
} from "../supazod"
import type { ProductDataForm } from "./components"

// Data Table Row Shapes for Column Definitions
export type AdminListingGridRow = z.infer<
  typeof publicVwAdminListingsGridRowSchema
>

export type SubscriberRow = Subscriber

export type ProductRow = z.infer<typeof publicVwAdminProductsGridRowSchema>

// Admin Filters
export type AdminCustomerFilters = {
  search?: string | undefined
  role?: UserRole | undefined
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
  condition?: ConditionGrade | undefined
  status?: ListingStatus | undefined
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
  status?: OrderStatus | undefined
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
  categories: Category[]
}

export type EditListingClientProps = {
  listing: ListingRow
  products: { id: string; name: string; brand_id: string }[]
}

export type NewListingClientProps = {
  products: { id: string; name: string; brand_id: string }[]
}

export type EditProductClientProps = {
  product: ProductDataForm & { id: string }
  brands: Brand[]
  categories: Pick<Category, "id" | "name" | "slug">[]
}

export type NewProductClientProps = {
  brands: Brand[]
  categories: Pick<Category, "id" | "name" | "slug">[]
}
