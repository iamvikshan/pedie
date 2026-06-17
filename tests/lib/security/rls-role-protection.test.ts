import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { join } from 'path'

const migrationPath = join(
  import.meta.dir,
  '../../../supabase/migrations/20260531061005_remote_schema.sql'
)
const migration = readFileSync(migrationPath, 'utf-8')

describe('Role protection and auth hardening trigger', () => {
  test('migration file exists and is non-empty', () => {
    expect(migration.length).toBeGreaterThan(0)
  })

  test('does not contain insecure resolve_username RPC function to prevent email harvesting', () => {
    expect(migration).not.toContain('resolve_username')
  })

  test('trigger is attached to profiles table', () => {
    expect(migration).toContain('BEFORE UPDATE ON "public"."profiles"')
    expect(migration).toContain('FOR EACH ROW')
    expect(migration).toContain(
      'EXECUTE FUNCTION "public"."enforce_role_immutability"()'
    )
  })

  test('defines secure RLS policies for reviews table', () => {
    expect(migration).toContain(
      'CREATE POLICY "reviews_public_read" ON "public"."reviews"'
    )
    expect(migration).toContain(
      'CREATE POLICY "reviews_owner_insert" ON "public"."reviews"'
    )
    expect(migration).toContain(
      'CREATE POLICY "reviews_owner_update" ON "public"."reviews"'
    )
    expect(migration).toContain(
      'CREATE POLICY "reviews_owner_delete" ON "public"."reviews"'
    )
  })

  test('defines secure RLS policies for wishlist table', () => {
    expect(migration).toContain(
      'CREATE POLICY "wishlist_owner_all" ON "public"."wishlist"'
    )
  })

  test('explicitly enables RLS on reviews and wishlist tables', () => {
    expect(migration).toContain(
      'ALTER TABLE "public"."reviews" ENABLE ROW LEVEL SECURITY;'
    )
    expect(migration).toContain(
      'ALTER TABLE "public"."wishlist" ENABLE ROW LEVEL SECURITY;'
    )
  })
})
