import { describe, expect, test } from "bun:test"

const migration: string = await Bun.file(
  new URL("./20260626154121_phase_1_1_foundation_core.sql", import.meta.url),
).text()

describe("Phase 1.1 foundation core security", () => {
  test("migration file exists and is non-empty", () => {
    expect(migration.length).toBeGreaterThan(0)
  })

  test("protects privileged profile columns from non-admin updates", () => {
    const functionStart = migration.indexOf(
      "CREATE OR REPLACE FUNCTION public.protect_profiles_privileged_columns()",
    )
    const functionBody = migration.slice(
      functionStart,
      migration.indexOf("REVOKE EXECUTE", functionStart),
    )

    expect(functionBody).toContain("OLD.role IS DISTINCT FROM NEW.role")
    expect(functionBody).toContain(
      "OLD.is_active IS DISTINCT FROM NEW.is_active",
    )
    expect(functionBody).toContain("public.is_admin()")
    expect(functionBody).toContain(
      "You are not allowed to update privileged profile columns.",
    )
  })

  test("enables RLS on profiles and restricts owner and admin access", () => {
    expect(migration).toContain(
      "ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY",
    )
    expect(migration).toContain(
      "profiles_owner_update ON public.profiles FOR UPDATE",
    )
    expect(migration).toContain("profiles_admin_all ON public.profiles FOR ALL")
    expect(migration).toContain("auth.uid() = id")
  })

  test("revokes public execution on security-sensitive helpers", () => {
    expect(migration).toContain(
      "REVOKE EXECUTE ON FUNCTION public.protect_profiles_privileged_columns() FROM PUBLIC",
    )
    expect(migration).toContain(
      "REVOKE EXECUTE ON FUNCTION public.set_current_timestamp_updated_at() FROM PUBLIC",
    )
  })

  test("gen_random_uuid_v7 produces RFC 9562 UUIDv7 values", () => {
    expect(migration).toContain(
      "CREATE OR REPLACE FUNCTION public.gen_random_uuid_v7()",
    )
    expect(migration).toContain("set_bit(v_bytes, 48, 0)")
    expect(migration).toContain("set_bit(v_bytes, 49, 0)")
    expect(migration).toContain("set_bit(v_bytes, 50, 1)")
    expect(migration).toContain("set_bit(v_bytes, 51, 1)")
    expect(migration).toContain("set_bit(v_bytes, 64, 1)")
    expect(migration).toContain("set_bit(v_bytes, 65, 0)")
    expect(migration).toContain(
      "REVOKE EXECUTE ON FUNCTION public.gen_random_uuid_v7() FROM PUBLIC",
    )
    expect(migration).toContain("v_version <> '7'")
    expect(migration).toContain("v_variant NOT IN ('8', '9', 'a', 'b')")
  })
})
