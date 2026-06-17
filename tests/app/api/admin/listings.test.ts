import { beforeEach, describe, expect, mock, test } from 'bun:test'

/* eslint-disable @typescript-eslint/no-explicit-any */

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockGetUser = mock(() => Promise.resolve(null as any))
const mockIsUserAdmin = mock(() => Promise.resolve(false))
const mockGetUserRole = mock(async () => {
  const isAdmin = await mockIsUserAdmin()
  return isAdmin ? 'admin' : 'user'
})

await mock.module('@lib/auth', () => ({
  getUser: mockGetUser,
}))

await mock.module('@lib/auth/admin', () => ({
  isUserAdmin: mockIsUserAdmin,
  getUserRole: mockGetUserRole,
}))

await mock.module('@lib/data/audit', () => ({
  logAdminEvent: mock(),
}))

const mockGetAdminListings = mock<any>(() =>
  Promise.resolve({
    data: [],
    total: 0,
    page: 1,
    totalPages: 0,
  })
)
const mockCreateListing = mock<any>(() =>
  Promise.resolve({ id: 'listing-1', sku: 'PD-ABC12' })
)
const mockUpdateListing = mock<any>(() =>
  Promise.resolve({ id: 'listing-1', sku: 'PD-ABC12' })
)
const mockDeleteListing = mock<any>(() => Promise.resolve(true))

const {
  listingCreateSchema,
  listingUpdateSchema,
  productCreateSchema,
  productUpdateSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
} = await import('@data/admin')

await mock.module('@data/admin', () => ({
  listingCreateSchema,
  listingUpdateSchema,
  productCreateSchema,
  productUpdateSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  getAdminListings: mockGetAdminListings,
  createListing: mockCreateListing,
  updateListing: mockUpdateListing,
  deleteListing: mockDeleteListing,
  getAdminProducts: mock(() =>
    Promise.resolve({ data: [], total: 0, page: 1, totalPages: 0 })
  ),
  createProduct: mock(),
  updateProduct: mock(),
  deleteProduct: mock(),
  getAdminCategories: mock(() => Promise.resolve([])),
  createCategory: mock(),
  updateCategory: mock(),
  deleteCategory: mock(),
}))

// Import AFTER mocking
const { GET, POST } = await import('@/app/api/admin/listings/route')
const { PUT, DELETE } = await import('@/app/api/admin/listings/[id]/route')

// ── Helpers ────────────────────────────────────────────────────────────────

function makeRequest(
  method: string,
  body?: Record<string, unknown>,
  url = 'http://localhost:3000/api/admin/listings'
) {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

const adminUser = { id: 'admin-user-1', email: 'admin@test.com' }
const normalUser = { id: 'normal-user-1', email: 'user@test.com' }

// ── Tests ──────────────────────────────────────────────────────────────────

describe('GET /api/admin/listings', () => {
  beforeEach(() => {
    mockGetUser.mockReset()
    mockIsUserAdmin.mockReset()
    mockGetAdminListings.mockReset()
    mockGetAdminListings.mockResolvedValue({
      data: [{ id: 'l1', sku: 'PD-TEST1' }],
      total: 1,
      page: 1,
      totalPages: 1,
    })
  })

  test('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue(null)
    const res = await GET(makeRequest('GET'))
    expect(res.status).toBe(401)
  })

  test('returns 403 when not admin', async () => {
    mockGetUser.mockResolvedValue(normalUser)
    mockIsUserAdmin.mockResolvedValue(false)
    const res = await GET(makeRequest('GET'))
    expect(res.status).toBe(403)
  })

  test('returns paginated listings for admin', async () => {
    mockGetUser.mockResolvedValue(adminUser)
    mockIsUserAdmin.mockResolvedValue(true)

    const res = await GET(
      makeRequest(
        'GET',
        undefined,
        'http://localhost:3000/api/admin/listings?page=1&limit=10'
      )
    )
    expect(res.status).toBe(200)

    const data = (await res.json()) as { data: unknown[]; total: number }
    expect(data.data).toHaveLength(1)
    expect(data.total).toBe(1)
  })
})

describe('POST /api/admin/listings', () => {
  beforeEach(() => {
    mockGetUser.mockReset()
    mockIsUserAdmin.mockReset()
    mockCreateListing.mockReset()
    mockCreateListing.mockResolvedValue({
      id: 'listing-1',
      sku: 'PD-ABC12',
    })
  })

  test('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue(null)
    const res = await POST(
      makeRequest('POST', {
        product_id: 'prod-1',
        retail_price: 50000,
        condition: 'good',
      })
    )
    expect(res.status).toBe(401)
  })

  test('returns 403 when not admin', async () => {
    mockGetUser.mockResolvedValue(normalUser)
    mockIsUserAdmin.mockResolvedValue(false)
    const res = await POST(
      makeRequest('POST', {
        product_id: 'prod-1',
        retail_price: 50000,
        condition: 'good',
      })
    )
    expect(res.status).toBe(403)
  })

  test('returns 400 when required fields missing', async () => {
    mockGetUser.mockResolvedValue(adminUser)
    mockIsUserAdmin.mockResolvedValue(true)
    const res = await POST(makeRequest('POST', { product_id: 'prod-1' }))
    expect(res.status).toBe(400)
  })

  test('creates listing with admin auth', async () => {
    mockGetUser.mockResolvedValue(adminUser)
    mockIsUserAdmin.mockResolvedValue(true)

    const res = await POST(
      makeRequest('POST', {
        product_id: 'prod-1',
        retail_price: 50000,
        condition: 'good',
        sku: 'PD-CUSTOM',
      })
    )
    expect(res.status).toBe(201)

    const data = (await res.json()) as { sku: string }
    expect(data.sku).toBe('PD-ABC12')
    expect(mockCreateListing).toHaveBeenCalledTimes(1)
  })

  test('creates listing without requiring client-side sku', async () => {
    mockGetUser.mockResolvedValue(adminUser)
    mockIsUserAdmin.mockResolvedValue(true)

    const res = await POST(
      makeRequest('POST', {
        product_id: 'prod-1',
        retail_price: 50000,
        condition: 'good',
      })
    )
    expect(res.status).toBe(201)

    const firstCall = mockCreateListing.mock.calls[0]
    const callArg = (firstCall ? firstCall[0] : undefined) as {
      product_id: string
      retail_price: number
      condition: string
    }
    expect(callArg.product_id).toBe('prod-1')
    expect(callArg.retail_price).toBe(50000)
    expect(callArg.condition).toBe('good')
  })
})

describe('PUT /api/admin/listings/[id]', () => {
  beforeEach(() => {
    mockGetUser.mockReset()
    mockIsUserAdmin.mockReset()
    mockUpdateListing.mockReset()
    mockUpdateListing.mockResolvedValue({
      id: 'listing-1',
      sku: 'PD-ABC12',
      retail_price: 60000,
    })
  })

  test('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue(null)
    const req = makeRequest('PUT', { retail_price: 60000 })
    const res = await PUT(req, {
      params: Promise.resolve({ id: 'listing-1' }),
    })
    expect(res.status).toBe(401)
  })

  test('returns 403 when not admin', async () => {
    mockGetUser.mockResolvedValue(normalUser)
    mockIsUserAdmin.mockResolvedValue(false)
    const req = makeRequest('PUT', { retail_price: 60000 })
    const res = await PUT(req, {
      params: Promise.resolve({ id: 'listing-1' }),
    })
    expect(res.status).toBe(403)
  })

  test('updates listing', async () => {
    mockGetUser.mockResolvedValue(adminUser)
    mockIsUserAdmin.mockResolvedValue(true)

    const req = makeRequest('PUT', { retail_price: 60000 })
    const res = await PUT(req, {
      params: Promise.resolve({ id: 'listing-1' }),
    })
    expect(res.status).toBe(200)

    const data = (await res.json()) as { retail_price: number }
    expect(data.retail_price).toBe(60000)
    expect(mockUpdateListing).toHaveBeenCalledWith('listing-1', {
      retail_price: 60000,
    })
  })

  test('returns 400 for invalid sale_price_kes', async () => {
    mockGetUser.mockResolvedValue(adminUser)
    mockIsUserAdmin.mockResolvedValue(true)

    const req = makeRequest('PUT', { sale_price: -1 })
    const res = await PUT(req, {
      params: Promise.resolve({ id: 'listing-1' }),
    })

    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({
      error: 'Invalid listing data',
    })
    expect(mockUpdateListing).not.toHaveBeenCalled()
  })

  test('returns 400 for invalid cost_kes', async () => {
    mockGetUser.mockResolvedValue(adminUser)
    mockIsUserAdmin.mockResolvedValue(true)

    const req = makeRequest('PUT', { landed_cost: 'invalid' })
    const res = await PUT(req, {
      params: Promise.resolve({ id: 'listing-1' }),
    })

    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({
      error: 'Invalid listing data',
    })
    expect(mockUpdateListing).not.toHaveBeenCalled()
  })

  test('returns 400 for invalid battery_health', async () => {
    mockGetUser.mockResolvedValue(adminUser)
    mockIsUserAdmin.mockResolvedValue(true)

    const req = makeRequest('PUT', { battery_health: 150 })
    const res = await PUT(req, {
      params: Promise.resolve({ id: 'listing-1' }),
    })

    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({
      error: 'Invalid listing data',
    })
    expect(mockUpdateListing).not.toHaveBeenCalled()
  })
})

describe('DELETE /api/admin/listings/[id]', () => {
  beforeEach(() => {
    mockGetUser.mockReset()
    mockIsUserAdmin.mockReset()
    mockDeleteListing.mockReset()
    mockDeleteListing.mockResolvedValue(true)
  })

  test('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue(null)
    const req = makeRequest('DELETE')
    const res = await DELETE(req, {
      params: Promise.resolve({ id: 'listing-1' }),
    })
    expect(res.status).toBe(401)
  })

  test('deletes listing', async () => {
    mockGetUser.mockResolvedValue(adminUser)
    mockIsUserAdmin.mockResolvedValue(true)

    const req = makeRequest('DELETE')
    const res = await DELETE(req, {
      params: Promise.resolve({ id: 'listing-1' }),
    })
    expect(res.status).toBe(200)

    const data = (await res.json()) as { success: boolean }
    expect(data.success).toBe(true)
    expect(mockDeleteListing).toHaveBeenCalledWith('listing-1')
  })
})
