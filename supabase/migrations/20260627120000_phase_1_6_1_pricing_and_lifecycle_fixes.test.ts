import { describe, expect, test } from "bun:test"

const migration: string = await Bun.file(
  new URL(
    "./20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql",
    import.meta.url,
  ),
).text()

describe("Phase 1.6.1 pricing and lifecycle fixes", () => {
  test("migration file exists and is non-empty", () => {
    expect(migration.length).toBeGreaterThan(0)
  })

  test("promotion decrement references the original order promotion", () => {
    const functionStart = migration.indexOf(
      "CREATE OR REPLACE FUNCTION public.decrement_promotion_uses_on_order_cancel()",
    )
    const functionBody = migration.slice(functionStart)

    expect(functionBody).toContain("OLD.promotion_id")
    expect(functionBody).not.toContain("NEW.promotion_id")
  })

  test("checkout price is clamped to never exceed the source price", () => {
    const functionStart = migration.indexOf(
      "CREATE OR REPLACE FUNCTION public.compute_offer_checkout_price()",
    )
    const functionBody = migration.slice(
      functionStart,
      migration.indexOf("REVOKE EXECUTE", functionStart),
    )

    expect(functionBody).toContain("LEAST(")
    expect(functionBody).toContain("NEW.retail_price")
    expect(functionBody).toContain("NEW.sale_price")
  })
})
