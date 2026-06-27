import { describe, expect, test } from "bun:test"

const migration: string = await Bun.file(
  new URL(
    "./20260627102104_phase_1_5_1_transactional_triggers.sql",
    import.meta.url,
  ),
).text()

describe("Phase 1.5.1 transactional triggers", () => {
  test("migration file exists and is non-empty", () => {
    expect(migration.length).toBeGreaterThan(0)
  })

  test("reduces stock before an order item is inserted", () => {
    expect(migration).toContain(
      "CREATE OR REPLACE FUNCTION public.reduce_stock_on_order()",
    )
    expect(migration).toContain(
      "DROP TRIGGER IF EXISTS trg_reduce_stock_on_order ON public.order_items",
    )
    expect(migration).toContain(
      "CREATE TRIGGER trg_reduce_stock_on_order\n    BEFORE INSERT ON public.order_items",
    )
    expect(migration).toContain("SELECT quantity, checkout_price")
    expect(migration).toContain("FOR UPDATE")
  })

  test("enforces promotion validity before applying a promotion", () => {
    expect(migration).toContain(
      "CREATE OR REPLACE FUNCTION public.increment_promotion_uses_on_order()",
    )
    expect(migration).toContain(
      "DROP TRIGGER IF EXISTS trg_increment_promotion_uses_on_order ON public.orders",
    )
    expect(migration).toContain(
      "CREATE TRIGGER trg_increment_promotion_uses_on_order\n    BEFORE INSERT ON public.orders",
    )
    expect(migration).toContain("is_active")
    expect(migration).toContain("current_uses")
    expect(migration).toContain("max_uses")
    expect(migration).toContain("minimum_order_value")
  })
})
