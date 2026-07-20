import { describe, expect, test } from "bun:test"
import {
  Effect,
  NotFoundError,
  SupabaseQueryError,
  ValidationError,
} from "@/lib/effect"
import { runJsonldEffect } from "@data/seo"

describe("runJsonldEffect", () => {
  test("returns successful JSON-LD", async () => {
    const jsonld = { "@context": "https://schema.org", "@type": "Product" }

    const result = await runJsonldEffect(
      "getProductSeoJsonLd",
      { slug: "phone" },
      Effect.succeed(jsonld),
    )

    expect(result).toEqual(jsonld)
  })

  test("returns null for a missing row", async () => {
    const result = await runJsonldEffect(
      "getGlobalSeoJsonLd",
      {},
      Effect.fail(
        new NotFoundError({
          resource: "vw_global_seo_jsonld",
          identifier: "query returned null",
        }),
      ),
    )

    expect(result).toBeNull()
  })

  test("returns null for invalid JSON-LD", async () => {
    const result = await runJsonldEffect(
      "getProductSeoJsonLd",
      { slug: "phone" },
      Effect.fail(
        new ValidationError({
          schema: "vw_product_seo_jsonld",
          message: "invalid jsonld",
          input: {},
        }),
      ),
    )

    expect(result).toBeNull()
  })

  test("returns null for a Supabase query error", async () => {
    const result = await runJsonldEffect(
      "getGlobalSeoJsonLd",
      {},
      Effect.fail(
        new SupabaseQueryError({
          table: "vw_global_seo_jsonld",
          code: "PGRST500",
          message: "query failed",
        }),
      ),
    )

    expect(result).toBeNull()
  })
})
