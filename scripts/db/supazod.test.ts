import { describe, expect, test } from "bun:test"
import { coerceNumerics } from "./supazod"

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
