import type { PaginationParams, SortOption } from "@app-types/ui/filters"
import type { PublicConditionGrade } from "@schemas/supazod"

export const CATALOG_PAGE_SIZE = 25

const splitUniqueValues = (value: string) => [
  ...new Set(
    value
      .split(",")
      .map(part => part.trim())
      .filter(Boolean),
  ),
]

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

  const conditionParam = getParam(searchParams.condition)
  if (conditionParam) {
    const allowedGrades: PublicConditionGrade[] = [
      "acceptable",
      "good",
      "excellent",
      "premium",
    ]
    const validGrades = splitUniqueValues(conditionParam).filter(
      (g): g is PublicConditionGrade =>
        allowedGrades.includes(g as PublicConditionGrade),
    )
    if (validGrades.length > 0) filters.condition = validGrades
  }

  const brandParam = getParam(searchParams.brand)
  if (brandParam) filters.brand = splitUniqueValues(brandParam)

  const storageParam = getParam(searchParams.storage)
  if (storageParam) filters.storage = splitUniqueValues(storageParam)

  const colorFamilyParam = getParam(searchParams.color_family)
  if (colorFamilyParam)
    filters.color_family = splitUniqueValues(colorFamilyParam)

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
  const allowedSorts: SortOption[] = ["newest", "price-asc", "price-desc"]
  const sort: SortOption = allowedSorts.includes(sortParam as SortOption)
    ? (sortParam as SortOption)
    : "newest"

  const pageParam = getParam(searchParams.page)
  const parsedPage = parseInt(pageParam ?? "", 10)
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
 * Checks if a hex color is considered "light" to determine text/icon contrast.
 */
export function isLightHex(hex?: string): boolean {
  if (!hex) return false
  return ["#ffffff", "#f5e6d3", "#f3e5ab", "#f4c430", "#d1d1d1"].includes(
    hex.toLowerCase(),
  )
}

// Composed Zod schema strictly using base sub-schemas from supazod.ts
import {
  publicBrandsRowSchema,
  publicCategoriesRowSchema,
  publicConditionGradeSchema,
} from "@schemas/supazod"
import { z } from "zod"

export const availableFiltersSchema = z
  .object({
    conditions: z.record(publicConditionGradeSchema, z.number()),
    brands: z.record(
      z.string(),
      publicBrandsRowSchema.pick({ name: true }).extend({ count: z.number() }),
    ),
    categories: z.record(
      z.string(),
      publicCategoriesRowSchema
        .pick({ name: true, image: true })
        .extend({ count: z.number() }),
    ),
    storages: z.record(z.string(), z.number()),
    colors: z.record(z.string(), z.number()),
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
