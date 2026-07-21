import { Effect, queryEffect, ValidationError } from "@/lib/effect"
import type { SupabaseQueryError, NotFoundError } from "@/lib/effect"
import { createClient } from "@lib/supabase/server"
import {
  publicVwProductSeoJsonldRowSchema,
  publicVwCategorySeoJsonldRowSchema,
  publicVwCollectionSeoJsonldRowSchema,
  publicVwGlobalSeoJsonldRowSchema,
} from "@schemas/supazod"

/**
 * Finalizes a JSON-LD fetch effect into an awaitable result for Server
 * Components: a missing row resolves to null; query/validation failures are
 * logged with structured context and also resolve to null.
 */
export function runJsonldEffect(
  action: string,
  annotations: Record<string, unknown>,
  effect: Effect.Effect<
    Record<string, unknown> | null,
    SupabaseQueryError | NotFoundError | ValidationError
  >,
): Promise<Record<string, unknown> | null> {
  return Effect.runPromise(
    effect.pipe(
      // INTENTIONAL: a missing SEO row is a valid empty result, not an error.
      Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
      Effect.catchAll(error =>
        Effect.logError("SEO JSON-LD fetch failed").pipe(
          Effect.annotateLogs({ action, ...annotations, error }),
          Effect.as(null),
        ),
      ),
    ),
  )
}

export async function getProductSeoJsonLd(
  productSlug: string,
): Promise<Record<string, unknown> | null> {
  const supabase = await createClient()
  return runJsonldEffect(
    "getProductSeoJsonLd",
    { slug: productSlug },
    queryEffect(
      "vw_product_seo_jsonld",
      supabase
        .from("vw_product_seo_jsonld")
        .select("jsonld")
        .eq("product_slug", productSlug)
        .maybeSingle(),
    ).pipe(
      Effect.flatMap(row =>
        Effect.try({
          try: () =>
            publicVwProductSeoJsonldRowSchema.pick({ jsonld: true }).parse(row)
              .jsonld as Record<string, unknown>,
          catch: e =>
            new ValidationError({
              schema: "vw_product_seo_jsonld",
              message: String(e),
              input: row,
            }),
        }),
      ),
    ),
  )
}

export async function getCategorySeoJsonLd(
  categorySlug: string,
): Promise<Record<string, unknown> | null> {
  const supabase = await createClient()
  return runJsonldEffect(
    "getCategorySeoJsonLd",
    { slug: categorySlug },
    queryEffect(
      "vw_category_seo_jsonld",
      supabase
        .from("vw_category_seo_jsonld")
        .select("jsonld")
        .eq("category_slug", categorySlug)
        .maybeSingle(),
    ).pipe(
      Effect.flatMap(row =>
        Effect.try({
          try: () =>
            publicVwCategorySeoJsonldRowSchema.pick({ jsonld: true }).parse(row)
              .jsonld as Record<string, unknown>,
          catch: e =>
            new ValidationError({
              schema: "vw_category_seo_jsonld",
              message: String(e),
              input: row,
            }),
        }),
      ),
    ),
  )
}

export async function getCollectionSeoJsonLd(
  collectionSlug: string,
): Promise<Record<string, unknown> | null> {
  const supabase = await createClient()
  return runJsonldEffect(
    "getCollectionSeoJsonLd",
    { slug: collectionSlug },
    queryEffect(
      "vw_collection_seo_jsonld",
      supabase
        .from("vw_collection_seo_jsonld")
        .select("jsonld")
        .eq("collection_slug", collectionSlug)
        .maybeSingle(),
    ).pipe(
      Effect.flatMap(row =>
        Effect.try({
          try: () =>
            publicVwCollectionSeoJsonldRowSchema
              .pick({ jsonld: true })
              .parse(row).jsonld as Record<string, unknown>,
          catch: e =>
            new ValidationError({
              schema: "vw_collection_seo_jsonld",
              message: String(e),
              input: row,
            }),
        }),
      ),
    ),
  )
}

export async function getGlobalSeoJsonLd(): Promise<Record<
  string,
  unknown
> | null> {
  const supabase = await createClient()
  return runJsonldEffect(
    "getGlobalSeoJsonLd",
    {},
    queryEffect(
      "vw_global_seo_jsonld",
      supabase.from("vw_global_seo_jsonld").select("jsonld").maybeSingle(),
    ).pipe(
      Effect.flatMap(row =>
        Effect.try({
          try: () =>
            publicVwGlobalSeoJsonldRowSchema.pick({ jsonld: true }).parse(row)
              .jsonld as Record<string, unknown>,
          catch: e =>
            new ValidationError({
              schema: "vw_global_seo_jsonld",
              message: String(e),
              input: row,
            }),
        }),
      ),
    ),
  )
}
