import { dataProvider as supabaseDataProvider } from "@refinedev/supabase"
import { createClient } from "@lib/supabase/client"

/**
 * Refine data provider backed by our sanctioned browser Supabase client. Every
 * read runs as the signed-in staff member, so RLS (the `*_staff_read` policies +
 * `authorize()`) is the authoritative row gate — Refine never sees more than the
 * caller's role allows.
 *
 * Refine does not ship a typed Supabase client. `@refinedev/supabase` declares
 * its parameter as `SupabaseClient<any, any, any, any, any>`, and
 * `SupabaseClient`'s protected members make our `Database`-generated client
 * structurally incompatible with it — upstream's own docs carry this same
 * suppression. The directive is load-bearing; only the reported code drifts
 * with dependency bumps (TS2445 on protected `rest` before, TS2379 on
 * protected `supabaseUrl` now), so a changed code does not mean the error
 * is gone. Confirm with `bun types` before ever deleting this line.
 */
// @ts-expect-error TS2379 our Database-typed client is not assignable to
// Refine's SupabaseClient<any, ...> parameter
// INTENTIONAL: Refine ships no typed Supabase client and upstream's own docs
// carry this suppression; see the note above for why the reported code drifts.
export const dataProvider = supabaseDataProvider(
  createClient() as unknown as Parameters<typeof supabaseDataProvider>[0],
)
