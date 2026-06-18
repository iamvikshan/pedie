import type { ReactNode, HTMLAttributes, ElementType } from "react"
import { z } from "zod"
import type {
  Listing,
  ProductFamily,
  Category,
  Brand,
  ProductWithBrand,
  ConditionGrade,
} from "../inventory"
import {
  brandCreateSchema,
  categoryCreateSchema,
  productCreateSchema,
  listingCreateSchema,
} from "../inventory"
import type {
  Profile,
  ReviewRow,
  OrderItemRow,
  OrderStatus,
  UserRole,
  OrderRow,
} from "../crm"
import type { Json } from "../supabase"
import type { ListingFilters, AvailableFilters, SortOption } from "./filters"
import type {
  ColumnDef,
  RowSelectionState,
  OnChangeFn,
} from "@tanstack/react-table"

export type ProductDeepDiveProps = {
  description: string | null
  specs: Json | null
}

export type BaseCardProps = {
  children: ReactNode
  className?: string
  hoverEffect?: boolean
}

export type GlassPopoutProps = {
  children: ReactNode
  className?: string
  isOpen: boolean
  onClose: () => void
}

export type LogoProps = {
  variant?: "icon" | "text" | "full"
  className?: string
  iconClassName?: string
  textClassName?: string
  href?: string
}

export type MotionFadeInProps = {
  children: ReactNode
  className?: string
  delay?: number
  duration?: number
  as?: ElementType
}

export type SpinnerProps = {
  size?: "sm" | "md" | "lg"
} & HTMLAttributes<HTMLSpanElement>

export type Step = {
  id: string
  name: string
}

export type StepIndicatorProps = {
  steps: Step[]
  currentStep: string
}

export type InputProps = {
  label?: string
  error?: string
  type?: string
  value?: string | number
  name?: string
  disabled?: boolean
  required?: boolean
} & Omit<HTMLAttributes<HTMLInputElement>, "size">

export type SelectProps = {
  label?: string
  error?: string
  value?: string | number
  name?: string
  disabled?: boolean
  required?: boolean
  children: ReactNode
} & Omit<HTMLAttributes<HTMLSelectElement>, "size">

export type AlertProps = {
  variant?: "default" | "destructive" | "success" | "warning"
} & HTMLAttributes<HTMLDivElement>

export type BadgeProps = {
  variant?:
    | "default"
    | "secondary"
    | "outline"
    | "success"
    | "destructive"
    | "warning"
} & HTMLAttributes<HTMLSpanElement>

export type ConditionBadgeProps = {
  grade: ConditionGrade
  className?: string
}

export type EmptyStateProps = {
  title: string
  description: string
  icon?: ReactNode
  action?: ReactNode
} & HTMLAttributes<HTMLDivElement>

export type ErrorBoundaryProps = {
  children: ReactNode
  fallback?: ReactNode
}

export type ErrorBoundaryState = {
  hasError: boolean
}

export type CheckboxFilterGroupProps = {
  title: string
  options: { label: string; value: string; count?: number }[]
  selectedValues: string[]
  onChange: (values: string[]) => void
}

export type PriceRangeFilterProps = {
  min: number
  max: number
  value: { min?: number; max?: number }
  onChange: (value: { min?: number; max?: number }) => void
}

export type ActiveFiltersProps = {
  currentFilters: ListingFilters
  availableFilters: AvailableFilters
  categorySlug: string | null
}

export type CatalogFilterSidebarProps = {
  availableFilters: AvailableFilters
  currentFilters: ListingFilters
  categorySlug: string | null
}

export type PaginationProps = {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export type SortDropdownProps = {
  currentSort: SortOption
  categorySlug: string | null
}

export type AddToBagProps = {
  listing: Listing
  siteUrl: string
}

export type BagItemProps = {
  listing: Listing
}

export type CheckoutModuleProps = {
  layout: "card" | "bar"
  listing: Listing
  warrantyMonths: number
  isPreorder?: boolean
  siteUrl: string
}

export type NotesProps = {
  grade: ConditionGrade
  notes: string[] | null
}

export type CustomerReviewsProps = {
  productId: string
}

export type ImageGalleryProps = {
  images: string[]
  productName: string
}

export type IncludesListProps = {
  includes: string[] | null
}

export type ProductDetailClientProps = {
  family: ProductFamily
  product: ProductWithBrand
  initialListing?: Listing
  siteUrl: string
}

export type ProductPageLayoutProps = {
  product: ProductWithBrand
  family: ProductFamily
  initialListing: Listing
  primaryCategory: Category | null
  relatedListings: Listing[]
  reviews: ReviewRow[]
  reviewStats: ReviewStats
}

export type ReferralCtaProps = {
  listing: Listing
  siteUrl: string
}

export type SimilarListingsProps = {
  listings: Listing[]
}

export type VariantDimension = "storage" | "color" | "condition"

export type VariantSelectorProps = {
  listings: Listing[]
  selectedListing: Listing
  onListingSelect: (listing: Listing) => void
}

export type CategoryShowcaseProps = {
  categories: Category[]
}

export type CategoryShowcaseWrapperProps = {
  children: ReactNode
}

export type CustomerFavoritesProps = {
  favorites: ProductFamily[]
}

export type HotDealsProps = {
  listings: Listing[]
}

export type AnimatedCounterProps = {
  value: number
  duration?: number
}

export type TechEssentialsTabsProps = {
  categories: Category[]
  children: ReactNode
}

export type OrderItemsListProps = {
  items: OrderItemRow[]
}

export type OrderStatusTimelineProps = {
  status: OrderStatus
  updatedAt: string | null
}

export type ProfileFormProps = {
  initialData?: Profile
  onSubmit: (data: Record<string, unknown>) => Promise<void>
}

export type CustomerRoleSwitcherProps = {
  userId: string
  currentRole: UserRole
  onRoleUpdated?: () => void
}

export type OrderStatusUpdaterProps = {
  orderId: string
  currentStatus: OrderStatus
  onStatusUpdated?: () => void
}

export type SyncLogProps = {
  logs: string[]
}

export type TrackingFormProps = {
  orderId: string
  currentTrackingNumber?: string | null
  currentCarrier?: string | null
  onUpdated?: () => void
}

export type CategoryDataForm = Omit<
  z.infer<typeof categoryCreateSchema>,
  "id" | "is_active" | "description"
> & {
  id?: string
  is_active?: boolean
  description?: string | null
}

export type CategoryFormProps = {
  initialData?: CategoryDataForm | undefined
  categories: Pick<Category, "id" | "name" | "slug">[]
  onSubmit: (data: CategoryDataForm) => Promise<void>
  mode?: "create" | "edit" | undefined
  formId?: string | undefined
  hideSubmitButton?: boolean | undefined
}

export type ListingDataForm = Omit<
  z.infer<typeof listingCreateSchema>,
  "id" | "sku" | "color_family" | "images" | "featured_override"
> & {
  id?: string
  sku?: string
  color_family?: string | null
  images?: string[] | null
  featured_override?: boolean | null
}

export type ListingFormProps = {
  initialData?: ListingDataForm | undefined
  products: { id: string; name: string; brand_id: string }[]
  onSubmit: (data: ListingDataForm) => Promise<void>
  mode?: "create" | "edit" | undefined
  formId?: string | undefined
  hideSubmitButton?: boolean | undefined
}

export type ProductDataForm = Omit<
  z.infer<typeof productCreateSchema>,
  "id" | "is_active"
> & {
  id?: string
  is_active?: boolean
  category_id?: string | null | undefined
}

export type ProductFormProps = {
  initialData?: ProductDataForm | undefined
  brands: Brand[]
  categories: Pick<Category, "id" | "name" | "slug">[]
  onSubmit: (data: ProductDataForm) => Promise<void>
  mode?: "create" | "edit" | undefined
  formId?: string | undefined
  hideSubmitButton?: boolean | undefined
}

export type BrandDataForm = Omit<
  z.infer<typeof brandCreateSchema>,
  "id" | "is_active"
> & {
  id?: string
  is_active?: boolean
  logoFile?: File | undefined
}

export type BrandFormProps = {
  initialData?: BrandDataForm | undefined
  onSubmit: (data: BrandDataForm) => Promise<void>
  mode?: "create" | "edit" | undefined
  formId?: string | undefined
  hideSubmitButton?: boolean | undefined
}

export type RecentOrdersProps = {
  orders: OrderRow[]
}

export type RevenueChartProps = {
  data: { date: string; revenue: number }[]
}

export type DataTableProps<TData, TValue> = {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  totalPages?: number
  currentPage?: number
  onPageChange?: (page: number) => void
  onPerPageChange?: (perPage: number) => void
  perPage?: number
  emptyMessage?: string
  emptyHint?: string
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  onRowDoubleClick?: (row: TData) => void
}

export type DataTablePaginationProps = {
  currentPage: number
  totalPages: number
  perPage: number
  onPageChange: (page: number) => void
  onPerPageChange: (perPage: number) => void
}

export type DataTableShellProps<TData> = {
  columns: ColumnDef<TData>[]
  data: TData[]
  totalPages?: number
  currentPage?: number
  perPage?: number
  searchKey?: string
  searchPlaceholder?: string
  searchValue?: string
  filters?: {
    key: string
    label: string
    options: { label: string; value: string }[]
  }[]
  filterValues?: Record<string, string>
  emptyMessage?: string
  emptyHint?: string
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
}

export type FilterOption = {
  label: string
  value: string
}

export type FilterConfig = {
  key: string
  label: string
  options: FilterOption[]
}

export type DataTableToolbarProps = {
  searchValue: string
  searchPlaceholder?: string
  onSearchChange: (value: string) => void
  filters?: FilterConfig[]
  filterValues?: Record<string, string>
  onFilterChange?: (key: string, value: string) => void
  selectedCount?: number
  bulkActions?: {
    label: string
    onClick: () => void
  }[]
}

export type ReviewStats = {
  averageRating: number
  totalReviews: number
  histogram: Record<1 | 2 | 3 | 4 | 5, number>
}

export type NewsletterStatus = "idle" | "loading" | "success" | "error"
export type ScrollDirection = "up" | "down"
