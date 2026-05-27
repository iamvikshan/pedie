import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { NextResponse } from 'next/server'

// Mutable result object to control the mocked profile role query output
let mockSingleResult: { data: unknown; error: unknown } = {
  data: null,
  error: null,
}

// Mock the low-level database client instead of the business logic roles module
mock.module('@lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          single: () => mockSingleResult,
        }),
      }),
    }),
  }),
}))

// Mock auth modules for server headers
mock.module('@lib/auth', () => ({
  getUser: mock(() => null),
}))

import { getUser } from '@lib/auth'
import { requireAdmin } from '@lib/auth/adminGuard'

const mockGetUser = getUser as ReturnType<typeof mock>

describe('requireAdmin', () => {
  beforeEach(() => {
    mockGetUser.mockReset()
    mockSingleResult = { data: null, error: null }
  })

  test('returns 401 when no user is authenticated', async () => {
    mockGetUser.mockResolvedValue(null)

    const result = await requireAdmin()

    expect(result).toBeInstanceOf(NextResponse)
    const body = await (result as NextResponse).json()
    expect(body.error).toBe('Unauthorized')
  })

  test('returns 403 when user is not admin', async () => {
    mockGetUser.mockResolvedValue({ id: 'user-1' })
    mockSingleResult = { data: { role: 'customer' }, error: null }

    const result = await requireAdmin()

    expect(result).toBeInstanceOf(NextResponse)
    const body = await (result as NextResponse).json()
    expect(body.error).toBe('Forbidden')
  })

  test('returns user when admin', async () => {
    const adminUser = { id: 'admin-1', email: 'admin@test.com' }
    mockGetUser.mockResolvedValue(adminUser)
    mockSingleResult = { data: { role: 'admin' }, error: null }

    const result = await requireAdmin()

    expect(result).not.toBeInstanceOf(NextResponse)
    expect(result).toEqual(adminUser as unknown as typeof result)
  })
})
