import { getUser } from '@lib/auth'
import { getUserRole } from './admin'
import { isStaffRole } from './roles'

/**
 * Super Admin auth guard for Next.js Server Actions.
 * Throws standard JS Errors instead of NextResponses.
 */
export async function requireAdminAction() {
  const user = await getUser()
  if (!user) {
    throw new Error('Unauthorized: You must be logged in.')
  }

  const role = await getUserRole(user.id)
  if (role !== 'admin') {
    throw new Error('Forbidden: Super Admin privileges required.')
  }

  return user
}

/**
 * General Staff auth guard for Next.js Server Actions.
 * Throws standard JS Errors instead of NextResponses.
 */
export async function requireStaffAction() {
  const user = await getUser()
  if (!user) {
    throw new Error('Unauthorized: You must be logged in.')
  }

  const role = await getUserRole(user.id)
  if (role === null || !isStaffRole(role)) {
    throw new Error('Forbidden: Staff privileges required.')
  }

  return { user, role }
}
