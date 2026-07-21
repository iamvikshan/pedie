import type { PaginationParams, SortOption } from "@app-types/ui/filters"
import type {
  PublicConditionGrade,
  PublicBrandsRow,
  PublicCategoriesRow,
  PublicColorDictionaryRow,
} from "@schemas/supazod"
import {
  publicBrandsRowSchema,
  publicCategoriesRowSchema,
  publicColorDictionaryRowSchema,
  publicConditionGradeSchema,
  z,
} from "@schemas/supazod"

export const CATALOG_PAGE_SIZE = 25

const splitUniqueValues = (value: string) => [
  ...new Set(
    value
      .split(",")
      .map(part => part.trim())
      .filter(Boolean),
  ),
]

function parseCondition(
  param: string | undefined,
): PublicConditionGrade[] | undefined {
  if (!param) return undefined
  const allowedGrades: PublicConditionGrade[] = [
    "acceptable",
    "good",
    "excellent",
    "premium",
  ]
  const validGrades = splitUniqueValues(param).filter(
    (g): g is PublicConditionGrade =>
      allowedGrades.includes(g as PublicConditionGrade),
  )
  return validGrades.length > 0 ? validGrades : undefined
}

function parseNumericParam(param: string | undefined): number | undefined {
  if (!param) return undefined
  const parsed = parseInt(param, 10)
  return Number.isFinite(parsed) ? parsed : undefined
}

/**
 * SERVER UTILITY: Parses Next.js searchParams into strict, typed backend filters.
 */
export function parseCatalogParams(
  searchParams: Record<string, string | string[] | undefined>,
) {
  const filters: Record<string, unknown> = {}

  // Next.js searchParams can sometimes be arrays. We normalize to string.
  const getParam = (val: string | string[] | undefined) =>
    Array.isArray(val) ? val[0] : val

  const addMultiValues = (param: string | undefined, key: string) => {
    if (param) filters[key] = splitUniqueValues(param)
  }

  const conditionParam = getParam(searchParams.condition)
  const condition = parseCondition(conditionParam)
  if (condition) filters.condition = condition

  addMultiValues(getParam(searchParams.brand), "brand")
  addMultiValues(getParam(searchParams.storage), "storage")
  addMultiValues(getParam(searchParams.color_family), "color_family")
  addMultiValues(getParam(searchParams.category), "category")

  // Attribute filters are encoded as ?attr_<code>=val1,val2 (one param per
  // attribute code). Collect into a { code: string[] } object for the RPC's
  // p_attributes JSONB parameter.
  const attributes: Record<string, string[]> = {}
  for (const [key, raw] of Object.entries(searchParams)) {
    if (!key.startsWith("attr_")) continue
    const code = key.slice(5) // strip "attr_" prefix
    const val = getParam(raw)
    if (val) attributes[code] = splitUniqueValues(val)
  }
  if (Object.keys(attributes).length > 0) filters.attributes = attributes

  const priceMin = parseNumericParam(getParam(searchParams.priceMin))
  if (priceMin !== undefined) filters.priceMin = priceMin

  const priceMax = parseNumericParam(getParam(searchParams.priceMax))
  if (priceMax !== undefined) filters.priceMax = priceMax

  const sortParam = getParam(searchParams.sort)
  const allowedSorts: SortOption[] = ["newest", "price-asc", "price-desc"]
  const sort: SortOption = allowedSorts.includes(sortParam as SortOption)
    ? (sortParam as SortOption)
    : "newest"

  const hasDiscountParam = getParam(searchParams.hasDiscount)
  if (hasDiscountParam === "true") {
    filters.hasDiscount = true
  }

  const pageParam = getParam(searchParams.page)
  const parsedPage = parseNumericParam(pageParam)
  const pagination: PaginationParams = {
    page: parsedPage !== undefined && parsedPage >= 1 ? parsedPage : 1,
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
  value: string | number | string[] | null | undefined,
): URLSearchParams {
  const params = new URLSearchParams(currentParams.toString())

  if (Array.isArray(value)) {
    if (value.length > 0) {
      params.set(key, value.join(","))
    } else {
      params.delete(key)
    }
  } else if (value !== undefined && value !== null && value !== "") {
    params.set(key, value.toString())
  } else {
    params.delete(key)
  }

  // Always reset page to 1 when any filter changes to prevent empty states
  if (key !== "page") {
    params.delete("page")
  }

  return params
}

/**
 * SERVER UTILITY: Builds a query string preserving every incoming searchParam
 * except those in `overrides`, which are applied last. Used for out-of-range
 * page redirects so filter/sort selections survive the redirect.
 */
export function preserveSearchParams(
  searchParams: Record<string, string | string[] | undefined>,
  overrides: Record<string, string | number>,
): string {
  const params = new URLSearchParams()
  for (const [key, raw] of Object.entries(searchParams)) {
    if (raw === undefined) continue
    if (Object.hasOwn(overrides, key)) continue
    const val = Array.isArray(raw) ? raw[0] : raw
    if (val !== undefined && val !== "") params.set(key, val)
  }
  for (const [key, val] of Object.entries(overrides)) {
    params.set(key, String(val))
  }
  return params.toString()
}

/**
 * Checks if a hex color is considered "light" to determine text/icon contrast.
 * Used as a fallback when the DB does not surface color_dictionary.is_light.
 */
export function isLightHex(hex?: string): boolean {
  if (!hex) return false
  return ["#ffffff", "#f5e6d3", "#f3e5ab", "#f4c430", "#d1d1d1"].includes(
    hex.toLowerCase(),
  )
}

// Facet result shape emitted by get_facet_counts. Types are composed from
// origin-table supazod schemas (z.pick / z.extend) so there is no frankenstein
// re-declaration of primitives (AGENTS: Zero Aliasing).
const brandFacetSchema = publicBrandsRowSchema
  .pick({ name: true })
  .extend({ count: z.number() })

const categoryFacetSchema = publicCategoriesRowSchema
  .pick({ name: true })
  .extend({ count: z.number() })

const colorFacetSchema = publicColorDictionaryRowSchema
  .pick({ hex_code: true, is_light: true })
  .extend({ count: z.number() })

export const availableFiltersSchema = z
  .object({
    conditions: z.record(publicConditionGradeSchema, z.number()),
    brands: z.record(z.string(), brandFacetSchema),
    categories: z.record(z.string(), categoryFacetSchema),
    storages: z.record(z.string(), z.number()),
    colors: z.record(z.string(), colorFacetSchema),
    attributes: z.record(z.string(), z.record(z.string(), z.number())),
    discount_status: z.record(z.string(), z.number()),
    price_range: z.object({
      min: z.number(),
      max: z.number(),
    }),
    total: z.number(),
  })
  .strict()

export type AvailableFilters = z.infer<typeof availableFiltersSchema>

// Minimal facet-option types the sidebar and active-filters actually render.
// Composed from origin supazod schemas via Pick — no padded rows.
export type CategoryFacetOption = Pick<PublicCategoriesRow, "slug" | "name">
export type BrandFacetOption = Pick<PublicBrandsRow, "slug" | "name">
export type ColorFacetOption = Pick<
  PublicColorDictionaryRow,
  "name" | "hex_code" | "is_light"
>

// Attribute facet: keyed by attribute code, each value maps option → count.
export type AttributeFacets = Record<string, Record<string, number>>

export type UiFacets = {
  category: CategoryFacetOption[]
  brand: BrandFacetOption[]
  condition: PublicConditionGrade[]
  storage: string[]
  color_family: ColorFacetOption[]
  attributes: AttributeFacets
  priceRange: { min: number; max: number }
}

/**
 * Shared mapper: transforms get_facet_counts output into the minimal facet
 * options the UI renders. Single source of truth (both /shop and /search page
 * variants previously duplicated this with hardcoded placeholder padding).
 */
export function mapAvailableFilters(available: AvailableFilters): UiFacets {
  return {
    category: Object.entries(available.categories).map(([slug, cat]) => ({
      slug,
      name: cat.name,
    })),
    brand: Object.entries(available.brands).map(([slug, b]) => ({
      slug,
      name: b.name,
    })),
    condition: Object.keys(available.conditions) as PublicConditionGrade[],
    storage: Object.keys(available.storages),
    color_family: Object.entries(available.colors).map(([name, c]) => ({
      name,
      hex_code: c.hex_code,
      is_light: c.is_light,
    })),
    attributes: available.attributes,
    priceRange: {
      min: available.price_range.min,
      max: available.price_range.max,
    },
  }
}
