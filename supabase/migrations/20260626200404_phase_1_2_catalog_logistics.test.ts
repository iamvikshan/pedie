import { describe, expect, test } from "bun:test"

const migration: string = await Bun.file(
  new URL("./20260626200404_phase_1_2_catalog_logistics.sql", import.meta.url),
).text()

describe("Phase 1.2 catalog and logistics", () => {
  test("migration file exists and is non-empty", () => {
    expect(migration.length).toBeGreaterThan(0)
  })

  test("uses uuidv7 for product primary keys", () => {
    expect(migration).toContain(
      "id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),",
    )
  })

  test("computes variant slugs from parent slug, storage, and color", () => {
    const functionStart = migration.indexOf(
      "CREATE OR REPLACE FUNCTION public.compute_variant_slug(",
    )
    const functionBody = migration.slice(
      functionStart,
      migration.indexOf("REVOKE EXECUTE", functionStart),
    )

    expect(functionBody).toContain("p_parent_slug")
    expect(functionBody).toContain("p_storage")
    expect(functionBody).toContain("p_color")
    expect(functionBody).toContain("RETURN p_parent_slug || v_suffix")
  })

  test("secures variant slug generation helpers", () => {
    expect(migration).toContain(
      "REVOKE EXECUTE ON FUNCTION public.compute_variant_slug(text, text, text) FROM PUBLIC",
    )
    expect(migration).toContain(
      "REVOKE EXECUTE ON FUNCTION public.generate_variant_slug() FROM PUBLIC",
    )
    expect(migration).toContain(
      "REVOKE EXECUTE ON FUNCTION public.cascade_variant_slug_on_group_update() FROM PUBLIC",
    )
  })

  test("cascades product_group slug changes to variant slugs", () => {
    expect(migration).toContain(
      "CREATE OR REPLACE FUNCTION public.cascade_variant_slug_on_group_update()",
    )
    expect(migration).toContain("AFTER UPDATE OF slug ON public.product_groups")
    expect(migration).toContain(
      "SET slug = public.compute_variant_slug(NEW.slug, storage, color)",
    )
  })

  test("counts only active offers in admin grids", () => {
    const activeOfferJoin =
      "LEFT JOIN public.offers o ON p.id = o.product_id AND o.status = 'active'"
    expect(
      (migration.match(new RegExp(activeOfferJoin, "g")) ?? []).length,
    ).toBe(2)
  })

  test("avoids redundant status key in active offer index", () => {
    expect(migration).toContain(
      "CREATE INDEX IF NOT EXISTS idx_offers_active_filter ON public.offers (quantity) WHERE status = 'active'",
    )
  })
})
