import { dataProvider as supabaseDataProvider } from "@refinedev/supabase"
import { createClient } from "@lib/supabase/client"

/**
 * Refine data provider backed by our sanctioned browser Supabase client. Every
 * read runs as the signed-in staff member, so RLS (the `*_staff_read` policies +
 * `authorize()`) is the authoritative row gate — Refine never sees more than the
 * caller's role allows.
 */
// @ts-expect-error TS2445 Property rest is protected and only accessible within class SupabaseClient and its subclasses.
export const dataProvider = supabaseDataProvider(createClient())
