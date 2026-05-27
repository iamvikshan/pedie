import { getUser } from '@lib/auth'
import { NextResponse } from 'next/server'
import { getUserRole } from './admin'
import { isStaffRole } from './roles'

/**
 * Super Admin auth guard for API route handlers (Write/Delete staff settings).
 */
export async function requireAdmin() {
  const user = await getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const role = await getUserRole(user.id)
  if (role === null) {
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    )
  }

  if (role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  return user
}

/**
 * General Staff auth guard for API route handlers (Overview dashboards, logs).
 */
export async function requireStaff() {
  const user = await getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const role = await getUserRole(user.id)
  if (role === null) {
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    )
  }

  if (!isStaffRole(role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  return { user, role }
}
