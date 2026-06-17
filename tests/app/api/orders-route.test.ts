import { beforeEach, describe, expect, mock, test } from 'bun:test'
import type { CreateOrderInput } from '@data/orders'

/* eslint-disable @typescript-eslint/no-explicit-any */

// ── Mocks ──────────────────────────────────────────────────────────────────

await mock.module('@lib/security/rateLimit', () => ({
  createRateLimiter: () => ({
    limit: () =>
      Promise.resolve({ success: true, limit: 5, remaining: 4, reset: 0 }),
  }),
}))

const mockGetUser = mock(() => Promise.resolve(null as any))
await mock.module('@lib/auth', () => ({ getUser: mockGetUser }))

const mockCreateOrder = mock(() =>
  Promise.resolve({
    id: 'order-123',
    status: 'pending',
    subtotal_kes: 50000,
    shipping_fee_kes: 0,
    total_kes: 50000,
    deposit_amount_kes: 2500,
    balance_due_kes: 47500,
  })
)
const mockGetOrderById = mock(() => Promise.resolve(null))
await mock.module('@data/orders', () => ({
  createOrder: mockCreateOrder,
  getOrderById: mockGetOrderById,
  getOrdersByUser: mock(() => Promise.resolve([])),
  updateOrderStatus: mock(() => Promise.resolve()),
  getOrderByPaymentRef: mock(() => Promise.resolve(null)),
  getTransactionForOrder: mock(() => Promise.resolve(null)),
}))

await mock.module('@lib/email/send', () => ({
  sendWelcomeEmail: mock(() => Promise.resolve()),
  sendOrderConfirmation: mock(() => Promise.resolve()),
  sendPaymentConfirmation: mock(() => Promise.resolve()),
  sendShippingUpdate: mock(() => Promise.resolve()),
  sendDeliveryConfirmation: mock(() => Promise.resolve()),
  sendOrderCancelled: mock(() => Promise.resolve()),
  sendRefundConfirmation: mock(() => Promise.resolve()),
}))

const { POST } = await import('@/app/api/orders/route')

// ── Helpers ────────────────────────────────────────────────────────────────

const authedUser = {
  id: 'user-123',
  email: 'test@example.com',
  user_metadata: { full_name: 'Test User' },
}

function makeRequest(body: Record<string, unknown>) {
  return new Request('http://localhost:3000/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const validBody = {
  items: [{ listing_sku: 'PD-ABC12', quantity: 1 }],
  shippingAddress: {
    full_name: 'John Doe',
    phone: '+254700000000',
    street: '123 Main St',
    city: 'Nairobi',
    county: 'Nairobi',
    country: 'Kenya',
  },
  paymentMethod: 'mpesa',
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe('POST /api/orders (server-side pricing)', () => {
  beforeEach(() => {
    mockGetUser.mockReset()
    mockCreateOrder.mockReset()
    mockCreateOrder.mockResolvedValue({
      id: 'order-123',
      status: 'pending',
      subtotal_kes: 50000,
      shipping_fee_kes: 0,
      total_kes: 50000,
      deposit_amount_kes: 2500,
      balance_due_kes: 47500,
    })
    mockGetOrderById.mockReset()
  })

  test('accepts only listing_sku and quantity in items', async () => {
    mockGetUser.mockResolvedValue(authedUser)

    const res = await POST(makeRequest(validBody))
    expect(res.status).toBe(201)

    const calls = mockCreateOrder.mock.calls as unknown[][]
    const callArg = calls[0]?.[0] as CreateOrderInput
    expect(callArg).toBeDefined()
    const firstItem = callArg.items[0]
    expect(firstItem).toBeDefined()
    if (!firstItem) return
    expect(firstItem).toEqual({ listing_sku: 'PD-ABC12', quantity: 1 })
    expect(firstItem as unknown as Record<string, unknown>).not.toHaveProperty(
      'unit_price_kes'
    )
    expect(firstItem as unknown as Record<string, unknown>).not.toHaveProperty(
      'deposit_kes'
    )
    expect(firstItem as unknown as Record<string, unknown>).not.toHaveProperty(
      'product_name'
    )
  })

  test('does not pass client-supplied pricing to createOrder', async () => {
    mockGetUser.mockResolvedValue(authedUser)

    const bodyWithPricing = {
      ...validBody,
      subtotal: 999999,
      depositTotal: 999,
      shippingFee: 500,
    }

    const res = await POST(makeRequest(bodyWithPricing))
    expect(res.status).toBe(201)

    const calls = mockCreateOrder.mock.calls as unknown[][]
    const callArg = calls[0]?.[0] as CreateOrderInput
    expect(callArg).toBeDefined()
    expect(callArg as unknown as Record<string, unknown>).not.toHaveProperty(
      'subtotal'
    )
    expect(callArg as unknown as Record<string, unknown>).not.toHaveProperty(
      'depositTotal'
    )
    expect(callArg as unknown as Record<string, unknown>).not.toHaveProperty(
      'shippingFee'
    )
  })

  test('rejects items without listing_sku', async () => {
    mockGetUser.mockResolvedValue(authedUser)

    const body = { ...validBody, items: [{ quantity: 1 }] }
    const res = await POST(makeRequest(body))
    expect(res.status).toBe(400)
  })

  test('rejects items with non-positive quantity', async () => {
    mockGetUser.mockResolvedValue(authedUser)

    const body = { ...validBody, items: [{ listing_sku: 'PD-X', quantity: 0 }] }
    const res = await POST(makeRequest(body))
    expect(res.status).toBe(400)
  })

  test('rejects empty items array', async () => {
    mockGetUser.mockResolvedValue(authedUser)

    const body = { ...validBody, items: [] }
    const res = await POST(makeRequest(body))
    expect(res.status).toBe(400)
  })

  test('rejects missing shippingAddress', async () => {
    mockGetUser.mockResolvedValue(authedUser)

    const body = {
      items: validBody.items,
      paymentMethod: validBody.paymentMethod,
    }
    const res = await POST(makeRequest(body))
    expect(res.status).toBe(400)
  })

  test('rejects missing paymentMethod', async () => {
    mockGetUser.mockResolvedValue(authedUser)

    const body = {
      items: validBody.items,
      shippingAddress: validBody.shippingAddress,
    }
    const res = await POST(makeRequest(body))
    expect(res.status).toBe(400)
  })
})
