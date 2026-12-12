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
 * protected members (`supabaseUrl`) make our `Database`-generated client
 * non-overlapping under Vercel's TypeScript 5.x (`TS2352`), while `as any` is
 * banned by oxlint and `@ts-expect-error` fails local `tsc` 7.2 (`TS2578`).
 */
export const dataProvider = supabaseDataProvider(
  // INTENTIONAL: SupabaseClient<Database> and SupabaseClient<any, any, any> do not overlap on protected supabaseUrl under TS 5.x (TS2352), and @ts-expect-error fails local tsc 7.2 (TS2578).
  createClient() as unknown as Parameters<typeof supabaseDataProvider>[0],
)
