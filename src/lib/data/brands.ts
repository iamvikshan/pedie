import { Effect, queryEffect, rpcEffect, ValidationError } from "@/lib/effect"
import { createClient } from "@lib/supabase/server"
import { publicBrandsRowSchema } from "@schemas/supazod"
import type { PublicBrandsRow } from "@schemas/supazod"

export async function getBrands(): Promise<PublicBrandsRow[]> {
  const supabase = await createClient()
  return Effect.runPromise(
    queryEffect(
      "brands",
      supabase
        .from("brands")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
    ).pipe(
      Effect.flatMap(rows =>
        Effect.try({
          try: () => publicBrandsRowSchema.array().parse(rows),
          catch: e =>
            new ValidationError({
              schema: "brands",
              message: String(e),
              input: rows,
            }),
        }),
      ),
      Effect.tapError(error =>
        Effect.logError("getBrands failed").pipe(
          Effect.annotateLogs({ error }),
        ),
      ),
      Effect.orElseSucceed((): PublicBrandsRow[] => []),
    ),
  )
}

// get_top_brands RETURNS TABLE of brand rows with the logo resolved to an
// absolute CDN url (Decision 51); parsed with publicBrandsRowSchema.
export async function getTopHeaderBrands(
  limit: number = 6,
): Promise<PublicBrandsRow[]> {
  const supabase = await createClient()
  return Effect.runPromise(
    rpcEffect(async () => {
      const { data, error } = await supabase.rpc("get_top_brands", {
        limit_count: limit,
      })
      if (error) throw error
      return data
    }, "get_top_brands").pipe(
      Effect.flatMap(data =>
        Effect.try({
          try: () =>
            publicBrandsRowSchema.array().parse(data === null ? [] : data),
          catch: e =>
            new ValidationError({
              schema: "get_top_brands",
              message: String(e),
              input: data,
            }),
        }),
      ),
      Effect.tapError(error =>
        Effect.logError("getTopHeaderBrands failed").pipe(
          Effect.annotateLogs({ error }),
        ),
      ),
      Effect.orElseSucceed((): PublicBrandsRow[] => []),
    ),
  )
}
