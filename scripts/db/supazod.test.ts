import { describe, expect, test } from "bun:test"
import { coerceNumerics, coerceUuids } from "./supazod"

describe("coerceNumerics", () => {
  /**
   * `msrp` is money and matches no money-ish word, which is why coercion cannot
   * be driven by names: the string PostgREST sends would fail to parse, and the
   * fetcher's catch would render an empty grid rather than raise.
   */
  test("coerces msrp, which the name heuristic missed", () => {
    const out = coerceNumerics("  msrp: z.number().nullable(),")
    expect(out.src).toContain("msrp: z.coerce.number()")
    expect(out.src).toContain(".nullable()")
  })

  test("still constrains money fields as non-negative", () => {
    expect(coerceNumerics("  sale_price: z.number(),").src).toContain(
      "sale_price: z.coerce.number().nonnegative(),",
    )
  })

  /**
   * The point of coercing by shape: a numeric column with no money-ish name is
   * still a string on the wire.
   */
  test("coerces an ordinary number field too", () => {
    expect(coerceNumerics("  battery_health: z.number(),").src).toContain(
      "battery_health: z.coerce.number(),",
    )
  })

  /**
   * `.nullable()` wraps the coercion, so null short-circuits instead of
   * coercing to 0. Without that ordering every optional numeric would arrive as
   * a zero.
   */
  test("preserves nullable and optional wrappers", () => {
    const out = coerceNumerics(
      "  landed_cost: z.number().optional().nullable(),",
    )
    expect(out.src).toBe(
      "  landed_cost: z.coerce.number().nonnegative().optional().nullable(),",
    )
  })

  test("leaves non-number fields alone", () => {
    const src = "  slug: z.string(),\n  is_active: z.boolean(),"
    expect(coerceNumerics(src).src).toBe(src)
  })

  /** Idempotent: re-running must not stack `.coerce` or double-count. */
  test("is idempotent", () => {
    const once = coerceNumerics("  quantity: z.number(),").src
    const twice = coerceNumerics(once).src
    expect(twice).toBe(once)
  })

  test("counts what it changed", () => {
    const out = coerceNumerics(
      "  sale_price: z.number(),\n  quantity: z.number(),\n  slug: z.string(),",
    )
    expect(out.count).toBe(2)
  })
})

test("preserves value-suffixed text fields and wrappers", () => {
  const source =
    "  option_value: z.string(),\n  text_value: z.string().optional().nullable(),"
  expect(coerceNumerics(source).src).toBe(source)
})

test("generated attribute schemas preserve text on Row, Insert and Update", async () => {
  const schemas = await import("../../src/schemas/supazod")
  for (const schema of [
    schemas.publicAttributeOptionsRowSchema,
    schemas.publicAttributeOptionsInsertSchema,
    schemas.publicAttributeOptionsUpdateSchema,
  ]) {
    expect(
      schema.pick({ option_value: true }).parse({ option_value: "128 GB" }),
    ).toEqual({ option_value: "128 GB" })
  }
  for (const schema of [
    schemas.publicProductAttributeValuesRowSchema,
    schemas.publicProductAttributeValuesInsertSchema,
    schemas.publicProductAttributeValuesUpdateSchema,
  ]) {
    expect(
      schema.pick({ text_value: true }).parse({ text_value: "Midnight" }),
    ).toEqual({ text_value: "Midnight" })
  }
})

describe("coerceUuids", () => {
  test("tightens primary and foreign *_id fields to z.uuid() while sparing opaque string IDs", () => {
    const input = [
      "export const exampleSchema = z.object({",
      "  id: z.string(),",
      "  order_id: z.string().nullable(),",
      "  gateway_transaction_id: z.string().nullable(),",
      "  provider_message_id: z.string().nullable(),",
      "  p_session_id: z.string(),",
      "})",
    ].join("\n")

    const { src, count } = coerceUuids(input)
    expect(count).toBe(2)
    expect(src).toContain("id: z.uuid(),")
    expect(src).toContain("order_id: z.uuid().nullable(),")
    expect(src).toContain("gateway_transaction_id: z.string().nullable(),")
    expect(src).toContain("provider_message_id: z.string().nullable(),")
    expect(src).toContain("p_session_id: z.string(),")
  })

  test("tightens UUID-valued RPC return schemas to z.uuid() and z.array(z.uuid())", () => {
    const sample = [
      "export const publicCheckoutBagReturnsSchema = z.string();",
      "export const publicCollectionProductIdsReturnsSchema = z.array(z.string());",
      "export const publicGenRandomUuidV7ReturnsSchema = z.string();",
      "export const publicAssetUrlReturnsSchema = z.string();",
    ].join("\n")
    const { src, count } = coerceUuids(sample)
    expect(count).toBe(3)
    expect(src).toContain(
      "export const publicCheckoutBagReturnsSchema = z.uuid();",
    )
    expect(src).toContain(
      "export const publicCollectionProductIdsReturnsSchema = z.array(z.uuid());",
    )
    expect(src).toContain(
      "export const publicGenRandomUuidV7ReturnsSchema = z.uuid();",
    )
    expect(src).toContain(
      "export const publicAssetUrlReturnsSchema = z.string();",
    )
  })
})

describe("publicReserveReceiptResendReturnsSchema", () => {
  test("accepts null reservation_token and retry_after_seconds on denied reservations", async () => {
    const { publicReserveReceiptResendReturnsSchema } =
      await import("../../src/schemas/supazod")
    expect(
      publicReserveReceiptResendReturnsSchema.parse([
        {
          allowed: false,
          reason: "max_resends",
          reservation_token: null,
          retry_after_seconds: null,
        },
      ]),
    ).toEqual([
      {
        allowed: false,
        reason: "max_resends",
        reservation_token: null,
        retry_after_seconds: null,
      },
    ])
  })
})
