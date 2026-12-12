import {
  publicBrandsRowSchema,
  publicCategoriesRowSchema,
  publicColorDictionaryRowSchema,
  publicConditionGradeSchema,
  z,
} from "@schemas/supazod"

// Facet-count result shape emitted by get_facet_counts (json return — dynamic
// shape validated here). Composed from origin-table supazod schemas wherever
// possible; the remainder is hand-typed because the RPC returns nested key/value
// maps that cannot be expressed as a TABLE return type.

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
    conditions: z.partialRecord(publicConditionGradeSchema, z.number()),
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
    total: z.number().int().nonnegative(),
  })
  .strict()

export type AvailableFilters = z.infer<typeof availableFiltersSchema>
