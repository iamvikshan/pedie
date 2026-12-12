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
    expect(out.src).toContain("msrp: pgNonnegativeNumber()")
    expect(out.src).toContain(".nullable()")
  })

  test("still constrains money fields as non-negative", () => {
    expect(coerceNumerics("  sale_price: z.number(),").src).toContain(
      "sale_price: pgNonnegativeNumber(),",
    )
  })

  /**
   * The point of coercing by shape: a numeric column with no money-ish name is
   * still a string on the wire.
   */
  test("coerces an ordinary number field too", () => {
    expect(coerceNumerics("  battery_health: z.number(),").src).toContain(
      "battery_health: pgNumber(),",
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
      "  landed_cost: pgNonnegativeNumber().optional().nullable(),",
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

    const moneyOnce = coerceNumerics("  sale_price: z.number().nullable(),")
    const moneyTwice = coerceNumerics(moneyOnce.src)
    expect(moneyTwice.src).toBe(moneyOnce.src)
    expect(moneyTwice.count).toBe(0)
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
  const schemas = await import("@schemas/supazod")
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

describe("generated pgNumber and pgNonnegativeNumber runtime validation", () => {
  test("pgNumber (quantity) accepts numbers and numeric strings, rejects blanks/booleans/non-finite", async () => {
    const { publicOffersUpdateSchema } = await import("@schemas/supazod")
    const qty = publicOffersUpdateSchema.shape.quantity

    for (const valid of [12.5, "12.5", "1e5", 0, -3, undefined]) {
      expect(qty.safeParse(valid).success).toBe(true)
    }
    for (const invalid of [
      "1e309",
      "12abc",
      Number.NaN,
      "",
      "   ",
      true,
      false,
      null,
    ]) {
      expect(qty.safeParse(invalid).success).toBe(false)
    }
  })

  test("pgNonnegativeNumber (sale_price) also rejects negatives", async () => {
    const { publicOffersUpdateSchema } = await import("@schemas/supazod")
    const price = publicOffersUpdateSchema.shape.sale_price

    for (const valid of [12.5, "12.5", "1e5", 0, undefined]) {
      expect(price.safeParse(valid).success).toBe(true)
    }
    for (const invalid of [
      -1,
      "-1",
      "1e309",
      "12abc",
      Number.NaN,
      "",
      "   ",
      true,
      false,
      null,
    ]) {
      expect(price.safeParse(invalid).success).toBe(false)
    }
  })

  test("publicVwOfferCardsRowSchema preserves nullable wrappers on numeric fields", async () => {
    const { publicVwOfferCardsRowSchema } = await import("@schemas/supazod")
    const slice = publicVwOfferCardsRowSchema.pick({
      sale_price: true,
      quantity: true,
    })

    expect(slice.parse({ sale_price: null, quantity: null })).toEqual({
      sale_price: null,
      quantity: null,
    })
    expect(slice.parse({ sale_price: "80499.00", quantity: "3" })).toEqual({
      sale_price: 80499,
      quantity: 3,
    })
    expect(slice.safeParse({ sale_price: "", quantity: 1 }).success).toBe(false)
    expect(slice.safeParse({ sale_price: -5, quantity: 1 }).success).toBe(false)
    expect(slice.safeParse({ sale_price: 100, quantity: true }).success).toBe(
      false,
    )
  })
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
  test("preserves nullable wrappers on publicReserveReceiptResendReturnsSchema after coerceNumerics -> coerceUuids", () => {
    const raw = [
      "export const publicReserveReceiptResendReturnsSchema = z.array(",
      "  z.object({",
      "    allowed: z.boolean(),",
      "    lease_token: z.string(),",
      "    reason: z.string(),",
      "    reservation_token: z.string(),",
      "    retry_after_seconds: z.number(),",
      "  })",
      ");",
    ].join("\n")

    const afterNumerics = coerceNumerics(raw)
    expect(afterNumerics.src).toContain("retry_after_seconds: pgNumber(),")

    const afterUuids = coerceUuids(afterNumerics.src)
    expect(afterUuids.count).toBe(3)
    expect(afterUuids.src).toContain("lease_token: z.string().nullish(),")
    expect(afterUuids.src).toContain(
      "reservation_token: z.string().nullable(),",
    )
    expect(afterUuids.src).toContain(
      "retry_after_seconds: pgNumber().nullable(),",
    )

    // Re-running coerceNumerics / coerceUuids on its own output is a no-op
    expect(coerceNumerics(afterUuids.src).count).toBe(0)
    expect(coerceUuids(afterUuids.src).count).toBe(0)
  })

  test("still coerces reservation_token and retry_after_seconds when lease_token is absent", () => {
    const legacy = [
      "export const publicReserveReceiptResendReturnsSchema = z.array(",
      "  z.object({",
      "    allowed: z.boolean(),",
      "    reason: z.string(),",
      "    reservation_token: z.string(),",
      "    retry_after_seconds: pgNumber(),",
      "  })",
      ");",
    ].join("\n")

    const afterUuids = coerceUuids(legacy)
    expect(afterUuids.count).toBe(2)
    expect(afterUuids.src).toContain(
      "reservation_token: z.string().nullable(),",
    )
    expect(afterUuids.src).toContain(
      "retry_after_seconds: pgNumber().nullable(),",
    )
  })

  test("accepts null lease_token, reservation_token, and retry_after_seconds on denied reservations", async () => {
    const { publicReserveReceiptResendReturnsSchema } =
      await import("../../src/schemas/supazod")
    expect(
      publicReserveReceiptResendReturnsSchema.parse([
        {
          allowed: false,
          lease_token: null,
          reason: "max_resends",
          reservation_token: null,
          retry_after_seconds: null,
        },
      ]),
    ).toEqual([
      {
        allowed: false,
        lease_token: null,
        reason: "max_resends",
        reservation_token: null,
        retry_after_seconds: null,
      },
    ])
  })

  test("generator rewrites raw reserve_receipt_resend output to make reservation_token and retry_after_seconds nullable", () => {
    const raw = `export const publicReserveReceiptResendReturnsSchema = z.array(
  z.object({
    allowed: z.boolean(),
    reason: z.string(),
    reservation_token: z.string(),
    retry_after_seconds: z.number(),
  }),
);`
    const coerced = coerceNumerics(raw)
    const { src } = coerceUuids(coerced.src)
    expect(src).toContain("reservation_token: z.string().nullable(),")
    expect(src).toContain("retry_after_seconds: z.coerce.number().nullable(),")
  })
})

describe("nullable RPC return schemas", () => {
  test("accepts null lease_expires_at when start_payment_outbox_attempt cannot start", async () => {
    const { publicStartPaymentOutboxAttemptReturnsSchema } =
      await import("../../src/schemas/supazod")
    expect(
      publicStartPaymentOutboxAttemptReturnsSchema.parse([
        { started: false, attempts: 0, lease_expires_at: null },
      ]),
    ).toEqual([{ started: false, attempts: 0, lease_expires_at: null }])
  })

  test("accepts null lease_token when claim_notification_send refuses claim", async () => {
    const { publicClaimNotificationSendReturnsSchema } =
      await import("../../src/schemas/supazod")
    expect(
      publicClaimNotificationSendReturnsSchema.parse([
        { claimed: false, lease_token: null },
      ]),
    ).toEqual([{ claimed: false, lease_token: null }])
  })

  test("accepts null source and source_url for public_offer_destination", async () => {
    const { publicPublicOfferDestinationReturnsSchema } =
      await import("../../src/schemas/supazod")
    expect(
      publicPublicOfferDestinationReturnsSchema.parse([
        { source: null, source_url: null },
      ]),
    ).toEqual([{ source: null, source_url: null }])
  })
})
