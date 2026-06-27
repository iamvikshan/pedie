import { describe, expect, test } from "bun:test"

const migration: string = await Bun.file(
  new URL("./20260626205548_phase_1_4_cart_engine.sql", import.meta.url),
).text()

describe("Phase 1.4 cart engine", () => {
  test("migration file exists and is non-empty", () => {
    expect(migration.length).toBeGreaterThan(0)
  })

  test("enforces a single active cart per person", () => {
    expect(migration).toContain(
      "CREATE UNIQUE INDEX idx_carts_one_active_per_person",
    )
    expect(migration).toContain("status = 'active'::public.cart_status")
  })

  test("prevents duplicate offers in the same cart", () => {
    expect(migration).toContain("UNIQUE (cart_id, offer_id)")
  })

  test("restricts cart status transitions to administrators", () => {
    const functionStart = migration.indexOf(
      "CREATE OR REPLACE FUNCTION public.enforce_cart_status_transition()",
    )
    const functionBody = migration.slice(
      functionStart,
      migration.indexOf("REVOKE EXECUTE", functionStart),
    )

    expect(functionBody).toContain("NOT public.is_admin()")
    expect(functionBody).toContain("NEW.status IS DISTINCT FROM OLD.status")
    expect(functionBody).toContain(
      "Cart status transitions are restricted to administrators",
    )
    expect(functionBody).not.toContain(
      "Self-service cart update cannot transition status to converted",
    )
  })

  test("revokes public execution on the status transition function", () => {
    expect(migration).toContain(
      "REVOKE EXECUTE ON FUNCTION public.enforce_cart_status_transition() FROM PUBLIC",
    )
  })
})
