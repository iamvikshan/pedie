import { describe, expect, test } from "bun:test"

const migration: string = await Bun.file(
  new URL(
    "./20260626212525_phase_1_5_orders_promotions.sql",
    import.meta.url,
  ),
).text()

describe("Phase 1.5 orders and promotions", () => {
  test("migration file exists and is non-empty", () => {
    expect(migration.length).toBeGreaterThan(0)
  })

  test("vw_cart_totals does not expose session secrets or promotion ids", () => {
    expect(migration).toContain("CREATE OR REPLACE VIEW public.vw_cart_totals")
    expect(migration).not.toContain("c.sid,")
    expect(migration).not.toContain("c.promotion_id,")

    const viewStart = migration.indexOf(
      "CREATE OR REPLACE VIEW public.vw_cart_totals",
    )
    const viewBody = migration.slice(
      viewStart,
      migration.indexOf("REVOKE ALL", viewStart),
    )
    expect(viewBody).toContain("GROUP BY c.id, c.person_id")
  })

  test("restricts vw_cart_totals to authenticated users", () => {
    expect(migration).toContain(
      "REVOKE ALL ON public.vw_cart_totals FROM PUBLIC",
    )
    expect(migration).toContain(
      "GRANT SELECT ON public.vw_cart_totals TO authenticated",
    )
    expect(migration).not.toContain(
      "GRANT SELECT ON public.vw_cart_totals TO authenticated, anon",
    )
  })
})
