import type { ReactNode, HTMLAttributes, ElementType } from 'react'
import type {
  Listing,
  ProductFamily,
  Category,
  Brand,
  ProductWithBrand,
} from '../product'
import type { Database, Json } from '../database'
import type { ListingFilters, AvailableFilters, SortOption } from './filters'
import type { ColumnDef } from '@tanstack/react-table'

export interface ProductDeepDiveProps {
  description: string | null
  specs: Json | null
}

// Basic Component Props
export interface BaseCardProps {
  children: ReactNode
  className?: string
  hoverEffect?: boolean
}

export interface GlassPopoutProps {
  children: ReactNode
  className?: string
  isOpen: boolean
  onClose: () => void
}

export interface LogoProps {
  className?: string
  variant?: 'full' | 'icon'
}

export interface MotionFadeInProps {
  children: ReactNode
  className?: string
  delay?: number
  duration?: number
  as?: ElementType
}

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  size?: 'sm' | 'md' | 'lg'
}

export interface Step {
  id: string
  name: string
}

export interface StepIndicatorProps {
  steps: Step[]
  currentStep: string
}

// Form Elements Props
export interface InputProps extends Omit<
  HTMLAttributes<HTMLInputElement>,
  'size'
> {
  label?: string
  error?: string
  type?: string
  value?: string | number
  name?: string
  disabled?: boolean
  required?: boolean
}

export interface SelectProps extends Omit<
  HTMLAttributes<HTMLSelectElement>,
  'size'
> {
  label?: string
  error?: string
  value?: string | number
  name?: string
  disabled?: boolean
  required?: boolean
  children: ReactNode
}

// Alert & Badge
export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'destructive' | 'success' | 'warning'
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'secondary'
    | 'outline'
    | 'success'
    | 'destructive'
    | 'warning'
}

export interface ConditionBadgeProps {
  grade: Database['public']['Enums']['condition_grade']
  className?: string
}

// Empty State & Error Boundary
export interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  title: string
  description: string
  icon?: ReactNode
  action?: ReactNode
}

export interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
}

export interface ErrorBoundaryState {
  hasError: boolean
}

// Filters Primitives
export interface CheckboxFilterGroupProps {
  title: string
  options: { label: string; value: string; count?: number }[]
  selectedValues: string[]
  onChange: (values: string[]) => void
}

export interface PriceRangeFilterProps {
  min: number
  max: number
  value: { min?: number; max?: number }
  onChange: (value: { min?: number; max?: number }) => void
}

// Catalog / E-commerce Cards and Grid Props
export interface ActiveFiltersProps {
  currentFilters: ListingFilters
  categorySlug: string
}

export interface CollectionBannerProps {
  category: Category
}

export interface CatalogFilterSidebarProps {
  availableFilters: AvailableFilters
  currentFilters: ListingFilters
  categorySlug: string
}

export interface SearchFilterSidebarProps {
  filters: AvailableFilters
  query: string
}

export interface ListingCardProps {
  listing: Listing
}

export interface ListingFamilyCardProps {
  family: ProductFamily
}

export interface ListingGridProps {
  listings: Listing[]
  columns?: 3 | 4
}

export interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export interface ProductGridProps {
  families: ProductFamily[]
}

export interface SortDropdownProps {
  currentSort: SortOption
  categorySlug: string
}

// PDP / Listing Detail Pages Props
export interface AddToCartProps {
  listing: Listing
}

export interface CartItemProps {
  listing: Listing
}

export interface CheckoutModuleProps {
  layout: 'card' | 'bar'
  listing: Listing
  warrantyMonths: number
  isPreorder?: boolean
}

export interface NotesProps {
  grade: Database['public']['Enums']['condition_grade']
  notes: string[] | null
}

export interface CustomerReviewsProps {
  productId: string
}

export interface ImageGalleryProps {
  images: string[]
  productName: string
}

export interface IncludesListProps {
  includes: string[] | null
}

export interface ProductDetailClientProps {
  family: ProductFamily
  product: ProductWithBrand
  initialListing?: Listing
}

export interface ProductPageLayoutProps {
  product: ProductWithBrand
  family: ProductFamily
  initialListing: Listing
  primaryCategory: Category | null
  relatedListings: Listing[]
  reviews: Database['public']['Tables']['reviews']['Row'][]
  reviewStats: ReviewStats
}

export interface ReferralCtaProps {
  listing: Listing
}

export interface SimilarListingsProps {
  listings: Listing[]
}

export type VariantDimension = 'storage' | 'color' | 'condition'

export interface VariantSelectorProps {
  listings: Listing[]
  selectedListing: Listing
  onListingSelect: (listing: Listing) => void
}

// Home Component Props
export interface CategoryShowcaseProps {
  categories: Category[]
}

export interface CategoryShowcaseWrapperProps {
  children: ReactNode
}

export interface CustomerFavoritesProps {
  favorites: ProductFamily[]
}

export interface HotDealsProps {
  listings: Listing[]
}

export interface AnimatedCounterProps {
  value: number
  duration?: number
}

export interface TechEssentialsTabsProps {
  categories: Category[]
  children: ReactNode
}

// Orders Components
export interface OrderItemsListProps {
  items: Database['public']['Tables']['order_items']['Row'][]
}

export interface OrderStatusTimelineProps {
  status: Database['public']['Enums']['order_status']
  updatedAt: string | null
}

// Form Component Props (Admin / Profile)
export interface ProfileFormProps {
  initialData?: Database['public']['Tables']['profiles']['Row']
  onSubmit: (data: Record<string, unknown>) => Promise<void>
}

export interface CustomerRoleSwitcherProps {
  userId: string
  currentRole: Database['public']['Enums']['user_role']
  onRoleUpdated?: () => void
}

export interface OrderStatusUpdaterProps {
  orderId: string
  currentStatus: Database['public']['Enums']['order_status']
  onStatusUpdated?: () => void
}

export interface SyncLogProps {
  logs: string[]
}

export interface TrackingFormProps {
  orderId: string
  currentTrackingNumber?: string | null
  currentCarrier?: string | null
  onUpdated?: () => void
}

// Data forms interfaces
export interface CategoryDataForm {
  id?: string
  name?: string
  slug?: string
  parent_id?: string | null
  image_url?: string | null
  sort_order?: number | null
}

export interface CategoryFormProps {
  initialData?: CategoryDataForm
  categories: Pick<Category, 'id' | 'name' | 'slug'>[]
  onSubmit: (data: Record<string, unknown>) => Promise<void>
}

export interface ListingDataForm {
  id?: string
  product_id?: string
  storage?: string | null
  color?: string | null
  condition?: Database['public']['Enums']['condition_grade']
  battery_health?: number | null
  price_kes?: number
  sale_price_kes?: number | null
  cost_kes?: number | null
  status?: Database['public']['Enums']['listing_status']
  is_featured?: boolean
  source?: string | null
  source_id?: string | null
  source_url?: string | null
  warranty_months?: number | null
  attributes?: Record<string, unknown> | null
  includes?: string[] | null
  notes?: string[] | null
  admin_notes?: string | null
  images?: string[] | null
}

export interface ListingFormProps {
  initialData?: ListingDataForm
  products: { id: string; name: string; brand_id: string }[]
  onSubmit: (data: Record<string, unknown>) => Promise<void>
}

export interface ProductDataForm {
  id?: string
  brand_id?: string
  name?: string
  slug?: string
  category_id?: string | null
  description?: string | null
  specs?: Json | null
  key_features?: string[] | null
  images?: string[] | null
}

export interface ProductFormProps {
  initialData?: ProductDataForm
  brands: Brand[]
  categories: Pick<Category, 'id' | 'name' | 'slug'>[]
  onSubmit: (data: Record<string, unknown>) => Promise<void>
}

export interface RecentOrdersProps {
  orders: Database['public']['Tables']['orders']['Row'][]
}

export interface RevenueChartProps {
  data: { date: string; revenue: number }[]
}

// Data Tables Shell / Layouts
export interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  totalPages?: number
  currentPage?: number
  onPageChange?: (page: number) => void
  onPerPageChange?: (perPage: number) => void
  perPage?: number
}

export interface DataTableColumnHeaderProps {
  title: string
  sortKey?: string
  currentSort?: string
  currentDirection?: 'asc' | 'desc'
  onSort?: (key: string) => void
}

export interface DataTablePaginationProps {
  currentPage: number
  totalPages: number
  perPage: number
  onPageChange: (page: number) => void
  onPerPageChange: (perPage: number) => void
}

export interface DataTableShellProps<TData> {
  columns: ColumnDef<TData, unknown>[]
  data: TData[]
  totalPages: number
  currentPage: number
  perPage?: number
  searchKey?: string
  searchPlaceholder?: string
  searchValue?: string
}

export interface FilterOption {
  label: string
  value: string
}

export interface FilterConfig {
  key: string
  label: string
  options: FilterOption[]
}

export interface DataTableToolbarProps {
  searchValue: string
  searchPlaceholder?: string
  onSearchChange: (value: string) => void
  filters?: FilterConfig[]
  filterValues?: Record<string, string>
  onFilterChange?: (key: string, value: string) => void
  selectedCount?: number
  bulkActions?: Array<{
    label: string
    onClick: () => void
  }>
}

export interface ReviewStats {
  averageRating: number
  totalReviews: number
  histogram: Record<1 | 2 | 3 | 4 | 5, number>
}

export interface WishlistItem {
  id: string
  product_id: string
  user_id: string
  created_at: string | null
  product: {
    id: string
    name: string
    brand_id: string
    image?: string | null
    images?: string[] | null
    brand: {
      name: string
      slug: string
    } | null
  } | null
}

export type NewsletterStatus = 'idle' | 'loading' | 'success' | 'error'
export type ScrollDirection = 'up' | 'down'
