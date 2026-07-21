import { Effect, queryEffect, rpcEffect, ValidationError } from "@/lib/effect"
import { createClient } from "@lib/supabase/server"
import {
  publicCategoriesRowSchema,
  publicGetCategoryBreadcrumbCteReturnsSchema,
} from "@schemas/supazod"
import type {
  PublicCategoriesRow,
  PublicGetCategoryBreadcrumbCteReturns,
} from "@schemas/supazod"

// vw_storefront_categories is a projection of categories with the image resolved
// to an absolute CDN url (Decision 51). Its columns match the categories row, so
// results are parsed with publicCategoriesRowSchema — no raw table select needed.
export async function getStorefrontCategories(
  client?: Awaited<ReturnType<typeof createClient>>,
): Promise<PublicCategoriesRow[]> {
  const supabase = client ?? (await createClient())
  return Effect.runPromise(
    queryEffect(
      "vw_storefront_categories",
      supabase
        .from("vw_storefront_categories")
        .select("*")
        .eq("is_active", true)
        .eq("show_in_nav", true)
        .order("name"),
    ).pipe(
      Effect.flatMap(rows =>
        Effect.try({
          try: () => publicCategoriesRowSchema.array().parse(rows),
          catch: e =>
            new ValidationError({
              schema: "vw_storefront_categories",
              message: String(e),
              input: rows,
            }),
        }),
      ),
      Effect.tapError(error =>
        Effect.logError("getStorefrontCategories failed").pipe(
          Effect.annotateLogs({ error }),
        ),
      ),
      Effect.orElseSucceed((): PublicCategoriesRow[] => []),
    ),
  )
}

export async function getCategoryBySlug(
  slug: string,
): Promise<PublicCategoriesRow | null> {
  const supabase = await createClient()
  return Effect.runPromise(
    queryEffect(
      "vw_storefront_categories",
      supabase
        .from("vw_storefront_categories")
        .select("*")
        .eq("slug", slug)
        .eq("is_active", true)
        .maybeSingle(),
    ).pipe(
      Effect.flatMap(row =>
        Effect.try({
          try: () => publicCategoriesRowSchema.parse(row),
          catch: e =>
            new ValidationError({
              schema: "vw_storefront_categories",
              message: String(e),
              input: row,
            }),
        }),
      ),
      // INTENTIONAL: a missing category is a valid empty result, not an error.
      Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
      Effect.tapError(error =>
        Effect.logError("getCategoryBySlug failed").pipe(
          Effect.annotateLogs({ slug, error }),
        ),
      ),
      Effect.orElseSucceed((): PublicCategoriesRow | null => null),
    ),
  )
}

export async function getCategoryBreadcrumb(
  slug: string,
): Promise<PublicGetCategoryBreadcrumbCteReturns> {
  const supabase = await createClient()
  return Effect.runPromise(
    rpcEffect(async () => {
      const { data, error } = await supabase.rpc(
        "get_category_breadcrumb_cte",
        {
          p_slug: slug,
        },
      )
      if (error) throw error
      return data
    }, "get_category_breadcrumb_cte").pipe(
      Effect.flatMap(data =>
        Effect.try({
          // rpcEffect passes null through when the RPC returns no rows (it
          // does not null-guard like queryEffect). Coerce to [] so the schema
          // parse succeeds without a spurious ValidationError log.
          try: () =>
            publicGetCategoryBreadcrumbCteReturnsSchema.parse(
              data === null ? [] : data,
            ),
          catch: e =>
            new ValidationError({
              schema: "get_category_breadcrumb_cte",
              message: String(e),
              input: data,
            }),
        }),
      ),
      Effect.tapError(error =>
        Effect.logError("getCategoryBreadcrumb failed").pipe(
          Effect.annotateLogs({ slug, error }),
        ),
      ),
      Effect.orElseSucceed((): PublicGetCategoryBreadcrumbCteReturns => []),
    ),
  )
}
