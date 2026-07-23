import { createClient } from "@lib/supabase/server"
import type { PublicProfilesRow } from "@schemas/supazod"

/**
 * Server-only authentication helpers.
 *
 * Import from '@lib/auth'. These read cookies via next/headers and must
 * never be imported into a client component.
 */

/** Get the current authenticated user, or null */
export async function getUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

export type AuthUser = NonNullable<Awaited<ReturnType<typeof getUser>>>

/** Get the current user's profile, or null */
export async function getProfile(): Promise<PublicProfilesRow | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single()

  if (error) {
    console.error(`Failed to fetch profile for user ${user.id}:`, error.message)
    return null
  }

  return data
}

/** Check if the current user is an admin */
export async function isAdmin(): Promise<boolean> {
  const profile = await getProfile()
  return profile?.role === "admin"
}

/** Require authentication — returns user or redirects */
export async function requireAuth(): Promise<AuthUser> {
  const user = await getUser()
  if (!user) {
    const { redirect } = await import("next/navigation")
    redirect("/auth")
    throw new Error("Unauthorized")
  }
  return user
}
