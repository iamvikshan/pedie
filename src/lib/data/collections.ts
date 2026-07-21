import { Effect, queryEffect, ValidationError } from "@/lib/effect"
import { createClient } from "@lib/supabase/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@app-types/supabase"
import {
  publicCollectionsRowSchema,
  publicVwHomepageCollectionsRowSchema,
} from "@schemas/supazod"
import type {
  PublicCollectionsRow,
  PublicVwHomepageCollectionsRow,
} from "@schemas/supazod"

/**
 * Homepage collection carousels. Reads vw_homepage_collections which embeds
 * flattened product cards; used by the homepage section renderer.
 */
export async function getHomepageCollections(): Promise<
  PublicVwHomepageCollectionsRow[]
> {
  const supabase = await createClient()
  return Effect.runPromise(
    queryEffect(
      "vw_homepage_collections",
      supabase
        .from("vw_homepage_collections")
        .select("*")
        .order("display_order", { ascending: true }),
    ).pipe(
      Effect.flatMap(rows =>
        Effect.try({
          try: () => publicVwHomepageCollectionsRowSchema.array().parse(rows),
          catch: e =>
            new ValidationError({
              schema: "vw_homepage_collections",
              message: String(e),
              input: rows,
            }),
        }),
      ),
      Effect.tapError(error =>
        Effect.logError("getHomepageCollections failed").pipe(
          Effect.annotateLogs({ error }),
        ),
      ),
      Effect.orElseSucceed((): PublicVwHomepageCollectionsRow[] => []),
    ),
  )
}

/**
 * Active, in-window collections for storefront routes (route generation,
 * sitemap, collection page metadata). Reads vw_storefront_collections.
 */
export async function getStorefrontCollections(
  client?: SupabaseClient<Database>,
): Promise<PublicCollectionsRow[]> {
  const supabase = client ?? (await createClient())
  return Effect.runPromise(
    queryEffect(
      "vw_storefront_collections",
      supabase
        .from("vw_storefront_collections")
        .select("*")
        .order("display_order", { ascending: true }),
    ).pipe(
      Effect.flatMap(rows =>
        Effect.try({
          try: () => publicCollectionsRowSchema.array().parse(rows),
          catch: e =>
            new ValidationError({
              schema: "vw_storefront_collections",
              message: String(e),
              input: rows,
            }),
        }),
      ),
      Effect.tapError(error =>
        Effect.logError("getStorefrontCollections failed").pipe(
          Effect.annotateLogs({ error }),
        ),
      ),
      Effect.orElseSucceed((): PublicCollectionsRow[] => []),
    ),
  )
}

export async function getStorefrontCollectionBySlug(
  slug: string,
): Promise<PublicCollectionsRow | null> {
  const supabase = await createClient()
  return Effect.runPromise(
    queryEffect(
      "vw_storefront_collections",
      supabase
        .from("vw_storefront_collections")
        .select("*")
        .eq("slug", slug)
        .maybeSingle(),
    ).pipe(
      Effect.flatMap(row =>
        Effect.try({
          try: () => publicCollectionsRowSchema.parse(row),
          catch: e =>
            new ValidationError({
              schema: "vw_storefront_collections",
              message: String(e),
              input: row,
            }),
        }),
      ),
      // INTENTIONAL: a missing collection is a valid empty result, not an error.
      Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
      Effect.tapError(error =>
        Effect.logError("getStorefrontCollectionBySlug failed").pipe(
          Effect.annotateLogs({ slug, error }),
        ),
      ),
      Effect.orElseSucceed((): PublicCollectionsRow | null => null),
    ),
  )
}
