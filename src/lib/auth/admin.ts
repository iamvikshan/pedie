import { createAdminClient } from '@lib/supabase/admin'
import type { UserRole } from '@lib/auth/roles'

/** Fetch a user's role directly from their profile (server-side, uses service role) */
export async function getUserRole(userId: string): Promise<UserRole | null> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single()

  if (error) {
    console.error(
      `Failed to fetch profile role for user ${userId}:`,
      error.message
    )
    return null
  }

  return data?.role ?? null
}

/** Check if a user ID has admin role (server-side, uses service role) */
export async function isUserAdmin(userId: string): Promise<boolean> {
  const role = await getUserRole(userId)
  return role === 'admin'
}
