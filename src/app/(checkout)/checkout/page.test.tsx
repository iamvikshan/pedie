import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { render, screen } from "@testing-library/react"
import { mockNextImage } from "@tests/utils"

mockNextImage()

const ORDER_ID = "11111111-1111-4111-8111-111111111111"

class RedirectError extends Error {
  constructor(public readonly location: string) {
    super(`NEXT_REDIRECT:${location}`)
  }
}

const mockRedirect = mock((url: string): never => {
  throw new RedirectError(url)
})
const mockGetUser = mock(() =>
  Promise.resolve<{ id: string } | null>({ id: "user-1" }),
)
const mockGetSessionId = mock(() => Promise.resolve<string | null>("sid-1"))
const mockGetActiveOrder = mock(() => Promise.resolve<unknown>(null))
const mockGetCheckoutPrefillData = mock(() => Promise.resolve(null))
const mockGetOrCreateActiveOrder = mock(() =>
  Promise.resolve({ order_id: ORDER_ID, status: "bag", is_new: false }),
)

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    redirect: mockRedirect,
    useRouter: () => ({ push: mock(), refresh: mock() }),
  }))
  await mock.module("@/config", () => ({
    MPESA_ENABLED: true,
    PAYPAL_ENABLED: true,
    SITE_URL: "https://pedie.ke",
    SITE_DOMAIN: "pedie.ke",
  }))
  await mock.module("@lib/auth", () => ({ getUser: mockGetUser }))
  await mock.module("@lib/session", () => ({ getSessionId: mockGetSessionId }))
  await mock.module("@data/orders", () => ({
    getActiveOrder: mockGetActiveOrder,
    getCheckoutPrefillData: mockGetCheckoutPrefillData,
    getOrCreateActiveOrder: mockGetOrCreateActiveOrder,
  }))
})

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    order: {
      id: ORDER_ID,
      order_number: "PED-100",
      user_id: "user-1",
      sid: "sid-1",
      status: "payment_due",
      total_amount: 4500,
      amount_due_now: 4500,
      contact_phone: "+254712345678",
      ...overrides,
    },
    totals: {
      amount_due_now: 4500,
      subtotal: 4500,
      total: 4500,
    },
    items: [
      {
        id: "item-1",
        quantity: 1,
        unit_price: 4500,
        line_total: 4500,
        product_name: "Test Product",
        variant_name: "Default",
        image_url: null,
      },
    ],
    siblings: {},
    latestAttempt: null,
    paymentSummaryUnavailable: false,
  }
}

describe("CheckoutPage", () => {
  beforeEach(() => {
    mockRedirect.mockClear()
    mockGetUser.mockReset()
    mockGetSessionId.mockReset()
    mockGetActiveOrder.mockReset()
    mockGetUser.mockResolvedValue({ id: "user-1" })
    mockGetSessionId.mockResolvedValue("sid-1")
  })

  test("BL5xi: redirects paid_refund_required orders to /checkout/refund-required", async () => {
    const { default: CheckoutPage } = await import("./page")
    mockGetActiveOrder.mockResolvedValue(
      makeOrder({ status: "paid_refund_required" }),
    )

    const caught = await Promise.resolve(
      CheckoutPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    ).then(
      () => null,
      (err: unknown) => err,
    )
    expect(caught).toBeInstanceOf(RedirectError)
    expect((caught as RedirectError).location).toBe(
      `/checkout/refund-required?orderId=${ORDER_ID}`,
    )
  })

  test("BL5xi: rejects non-owner before checking empty items", async () => {
    const { default: CheckoutPage } = await import("./page")
    mockGetActiveOrder.mockResolvedValue({
      ...makeOrder({ user_id: "other-user", sid: "other-sid" }),
      items: [],
    })

    const caught = await Promise.resolve(
      CheckoutPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    ).then(
      () => null,
      (err: unknown) => err,
    )
    expect(caught).toBeInstanceOf(RedirectError)
    expect((caught as RedirectError).location).toBe("/")
  })

  test("Brk61: renders unavailable alert instead of CheckoutFlow when paymentSummaryUnavailable is true", async () => {
    const { default: CheckoutPage } = await import("./page")
    mockGetActiveOrder.mockResolvedValue({
      ...makeOrder(),
      paymentSummaryUnavailable: true,
    })

    render(
      await CheckoutPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(
      screen.getByText(/couldn't load your payment status/i),
    ).toBeInTheDocument()
    expect(
      screen.queryByText(/Incomplete Payment Detected/i),
    ).not.toBeInTheDocument()
  })

  test("BL5wK: renders PaymentRecovery for active initiated M-Pesa attempt even when gateway_tx_id is null", async () => {
    const { default: CheckoutPage } = await import("./page")
    mockGetActiveOrder.mockResolvedValue({
      ...makeOrder(),
      paymentSummaryUnavailable: false,
      latestAttempt: {
        method: "mpesa",
        status: "initiated",
        gateway_tx_id: null,
        updated_at: new Date().toISOString(),
      },
    })

    render(
      await CheckoutPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(screen.getByText("Incomplete Payment Detected")).toBeInTheDocument()
  })

  test("BL5wK: renders PaymentRecovery for active pending_gateway M-Pesa attempt with gateway_tx_id", async () => {
    const { default: CheckoutPage } = await import("./page")
    mockGetActiveOrder.mockResolvedValue({
      ...makeOrder(),
      paymentSummaryUnavailable: false,
      latestAttempt: {
        method: "mpesa",
        status: "pending_gateway",
        gateway_tx_id: "ws_CO_ACTIVE",
        updated_at: new Date().toISOString(),
      },
    })

    render(
      await CheckoutPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(screen.getByText("Incomplete Payment Detected")).toBeInTheDocument()
  })

  test("BL5wK: falls back to CheckoutFlow for expired initiated M-Pesa attempt without gateway_tx_id", async () => {
    const { default: CheckoutPage } = await import("./page")
    mockGetActiveOrder.mockResolvedValue({
      ...makeOrder(),
      paymentSummaryUnavailable: false,
      latestAttempt: {
        method: "mpesa",
        status: "initiated",
        gateway_tx_id: null,
        updated_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      },
    })

    render(
      await CheckoutPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(
      screen.queryByText("Incomplete Payment Detected"),
    ).not.toBeInTheDocument()
  })

  test("BL5wK: renders PaymentRecovery for failed payment attempt", async () => {
    const { default: CheckoutPage } = await import("./page")
    mockGetActiveOrder.mockResolvedValue({
      ...makeOrder(),
      paymentSummaryUnavailable: false,
      latestAttempt: {
        method: "mpesa",
        status: "failed",
        gateway_tx_id: null,
        updated_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      },
    })

    render(
      await CheckoutPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(screen.getByText("Incomplete Payment Detected")).toBeInTheDocument()
  })

  test("CuDvh: preserves reconciliation lock past 2-minute window across page refresh", async () => {
    const { default: CheckoutPage, getPendingMpesaRecovery } =
      await import("./page")
    const staleAttempt = {
      method: "mpesa" as const,
      status: "initiated" as const,
      gateway_tx_id: null,
      updated_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      reconciliationRequired: true,
      reconciliationCheckoutRequestId: "ws_CO_STALE_REC",
    }

    const recovery = getPendingMpesaRecovery(staleAttempt, Date.now())
    expect(recovery.reconciliationLocked).toBe(true)
    expect(recovery.gatewayTxId).toBe("ws_CO_STALE_REC")

    mockGetActiveOrder.mockResolvedValue({
      ...makeOrder(),
      paymentSummaryUnavailable: false,
      latestAttempt: staleAttempt,
    })

    render(
      await CheckoutPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(screen.getByText("Incomplete Payment Detected")).toBeInTheDocument()
  })
})
