import type {
  ListingFilters,
  PaginationParams,
  SortOption,
} from '@app-types/ui/filters'
import type { ConditionGrade } from '@app-types/product'

export const CATALOG_PAGE_SIZE = 25

const splitUniqueValues = (value: string) =>
  Array.from(
    new Set(
      value
        .split(',')
        .map(part => part.trim())
        .filter(Boolean)
    )
  )

// A representative hex for broad color families used in the Sidebar
export const COLOR_FAMILY_HEX_MAP: Record<string, string> = {
  black: '#1c1c1c',
  white: '#ffffff',
  silver: '#d1d1d1',
  gray: '#5c5c5c',
  grey: '#5c5c5c',
  gold: '#f3e5ab',
  rose_gold: '#b76e79',
  blue: '#204169',
  red: '#a52a2a',
  green: '#3c6e47',
  yellow: '#f4c430',
  purple: '#6a0dad',
  pink: '#ffc0cb',
  orange: '#ffa500',
  titanium: '#878681',
}

/**
 * SERVER UTILITY: Parses Next.js searchParams into strict, typed backend filters.
 */
export function parseCatalogParams(
  searchParams: Record<string, string | string[] | undefined>
) {
  const filters: ListingFilters = {}

  // Next.js searchParams can sometimes be arrays. We normalize to string.
  const getParam = (val: string | string[] | undefined) =>
    Array.isArray(val) ? val[0] : val

  const conditionParam = getParam(searchParams.condition)
  if (conditionParam) {
    const allowedGrades: ConditionGrade[] = [
      'acceptable',
      'good',
      'excellent',
      'premium',
    ]
    const validGrades = splitUniqueValues(conditionParam).filter(
      (g): g is ConditionGrade => allowedGrades.includes(g as ConditionGrade)
    )
    if (validGrades.length > 0) filters.condition = validGrades
  }

  const brandParam = getParam(searchParams.brand)
  if (brandParam) filters.brand = splitUniqueValues(brandParam)

  const storageParam = getParam(searchParams.storage)
  if (storageParam) filters.storage = splitUniqueValues(storageParam)

  const colorParam = getParam(searchParams.color)
  if (colorParam) filters.color = splitUniqueValues(colorParam)

  const categoryParam = getParam(searchParams.category)
  if (categoryParam) filters.category = splitUniqueValues(categoryParam)

  const priceMinParam = getParam(searchParams.priceMin)
  if (priceMinParam) {
    const parsed = parseInt(priceMinParam, 10)
    if (Number.isFinite(parsed)) filters.priceMin = parsed
  }

  const priceMaxParam = getParam(searchParams.priceMax)
  if (priceMaxParam) {
    const parsed = parseInt(priceMaxParam, 10)
    if (Number.isFinite(parsed)) filters.priceMax = parsed
  }

  const sortParam = getParam(searchParams.sort)
  const allowedSorts: SortOption[] = ['newest', 'price-asc', 'price-desc']
  const sort: SortOption = allowedSorts.includes(sortParam as SortOption)
    ? (sortParam as SortOption)
    : 'newest'

  const pageParam = getParam(searchParams.page)
  const parsedPage = parseInt(pageParam || '', 10)
  const pagination: PaginationParams = {
    page: Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
    perPage: CATALOG_PAGE_SIZE,
  }

  return { filters, sort, pagination }
}

/**
 * CLIENT UTILITY: Predictably updates URL parameters without mutating in place.
 * Ensures pagination is safely reset when filters change.
 */
export function updateFilterParams(
  currentParams: URLSearchParams,
  key: string,
  value: string | number | string[] | null | undefined
): URLSearchParams {
  const params = new URLSearchParams(currentParams.toString())

  if (Array.isArray(value)) {
    if (value.length > 0) {
      params.set(key, value.join(','))
    } else {
      params.delete(key)
    }
  } else if (value !== undefined && value !== null && value !== '') {
    params.set(key, value.toString())
  } else {
    params.delete(key)
  }

  // Always reset page to 1 when any filter changes to prevent empty states
  if (key !== 'page') {
    params.delete('page')
  }

  return params
}

/**
 * Checks if a hex color is considered "light" to determine text/icon contrast.
 */
export function isLightHex(hex?: string): boolean {
  if (!hex) return false
  return ['#ffffff', '#f5e6d3', '#f3e5ab', '#f4c430', '#d1d1d1'].includes(
    hex.toLowerCase()
  )
}
