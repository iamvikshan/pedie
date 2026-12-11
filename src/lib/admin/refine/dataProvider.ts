import { dataProvider as supabaseDataProvider } from "@refinedev/supabase"
import { createClient } from "@lib/supabase/client"

/**
 * Refine data provider backed by our sanctioned browser Supabase client. Every
 * read runs as the signed-in staff member, so RLS (the `*_staff_read` policies +
 * `authorize()`) is the authoritative row gate — Refine never sees more than the
 * caller's role allows.
 *
 * Refine does not ship a typed Supabase client. `@refinedev/supabase` declares
 * its parameter as `SupabaseClient<any, any, any>`, and `SupabaseClient`'s
 * protected members + `exactOptionalPropertyTypes` can make our
 * `Database`-generated client incompatible with it (TS2379 on Vercel's build,
 * whereas local `tsc` 7.2 does not always emit TS2379, causing `@ts-expect-error`
 * to fail with TS2578). A direct boundary cast to the parameter type (without
 * `as unknown`) satisfies both environments.
 */
// INTENTIONAL: Refine ships no typed Supabase client; see note above.
export const dataProvider = supabaseDataProvider(
  createClient() as Parameters<typeof supabaseDataProvider>[0],
)
