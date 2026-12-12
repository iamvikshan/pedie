import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { render, screen } from "@testing-library/react"

const ORDER_ID = "11111111-1111-4111-8111-111111111111"

const mockGetUser = mock(() => Promise.resolve<{ id: string } | null>(null))
const mockGetSessionId = mock(() => Promise.resolve<string | null>(null))
const mockGetOrderById = mock(() =>
  Promise.resolve<Record<string, unknown> | null>(null),
)

beforeAll(async () => {
  await mock.module("@lib/auth", () => ({ getUser: mockGetUser }))
  await mock.module("@lib/session", () => ({ getSessionId: mockGetSessionId }))
  await mock.module("@data/orders", () => ({
    getOrderById: mockGetOrderById,
  }))
})

beforeEach(() => {
  mockGetUser.mockReset()
  mockGetSessionId.mockReset()
  mockGetOrderById.mockReset()
  mockGetUser.mockResolvedValue(null)
  mockGetSessionId.mockResolvedValue(null)
  mockGetOrderById.mockResolvedValue(null)
})

describe("RefundRequiredPage", () => {
  test("informs the shopper that payment was received, instructs them not to pay again, and shows dynamic support email", async () => {
    const { default: RefundRequiredPage } = await import("./page")
    render(await RefundRequiredPage())

    expect(
      screen.getByRole("heading", { name: /payment received/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/was received/i)).toBeInTheDocument()
    expect(screen.getByText(/please do not pay again/i)).toBeInTheDocument()
    const emailLink = screen.getByRole("link", {
      name: /refund-support@/i,
    })
    expect(emailLink).toHaveAttribute(
      "href",
      expect.stringMatching(/^mailto:refund-support@/),
    )
  })

  test("shows order and payment reference details for the owning shopper", async () => {
    const { default: RefundRequiredPage } = await import("./page")
    mockGetUser.mockResolvedValue({ id: "user-1" })
    mockGetOrderById.mockResolvedValue({
      id: ORDER_ID,
      user_id: "user-1",
      sid: null,
      order_number: "PED-2026-009",
      status: "paid_refund_required",
      payment_method: "paypal",
      gateway_transaction_id: "PAYPAL-ORDER-9",
      amount_due_now: 4500,
      collected_amount: 34.62,
      collected_currency: "USD",
      gateway_amount: 34.62,
      gateway_currency: "USD",
    })

    render(
      await RefundRequiredPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(screen.getByText("PED-2026-009")).toBeInTheDocument()
    expect(screen.getByText("PayPal")).toBeInTheDocument()
    expect(screen.getByText("PAYPAL-ORDER-9")).toBeInTheDocument()
    expect(screen.getByText(/34\.62 USD/)).toBeInTheDocument()
  })

  test("C8kcQ & C8uHk: shows collected_amount instead of expected amount_due_now on mismatched payments", async () => {
    const { default: RefundRequiredPage } = await import("./page")
    mockGetUser.mockResolvedValue({ id: "user-1" })
    mockGetOrderById.mockResolvedValue({
      id: ORDER_ID,
      user_id: "user-1",
      sid: null,
      order_number: "PED-2026-010",
      status: "paid_refund_required",
      payment_method: "mpesa",
      gateway_transaction_id: "ws_CO_MISMATCH",
      amount_due_now: 4500,
      collected_amount: 4000,
      collected_currency: "KES",
      gateway_amount: null,
      gateway_currency: null,
    })

    render(
      await RefundRequiredPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(screen.getByText(/4,000/)).toBeInTheDocument()
    expect(screen.queryByText(/4,500/)).not.toBeInTheDocument()
  })

  test("C8kcQ & C8uHk: shows Awaiting verification when collected_amount is missing even if gateway_amount is present", async () => {
    const { default: RefundRequiredPage } = await import("./page")
    mockGetUser.mockResolvedValue({ id: "user-1" })
    mockGetOrderById.mockResolvedValue({
      id: ORDER_ID,
      user_id: "user-1",
      sid: null,
      order_number: "PED-2026-011",
      status: "paid_refund_required",
      payment_method: "paypal",
      gateway_transaction_id: "PAYPAL_UNKNOWN",
      amount_due_now: 4500,
      collected_amount: null,
      collected_currency: null,
      gateway_amount: 34.62,
      gateway_currency: "USD",
    })

    render(
      await RefundRequiredPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(screen.getByText("Awaiting verification")).toBeInTheDocument()
    expect(screen.queryByText(/34\.62/)).not.toBeInTheDocument()
    expect(screen.queryByText(/4,500/)).not.toBeInTheDocument()
  })

  test("does not expose order details to a non-owner", async () => {
    const { default: RefundRequiredPage } = await import("./page")
    mockGetUser.mockResolvedValue({ id: "other-user" })
    mockGetSessionId.mockResolvedValue("other-sid")
    mockGetOrderById.mockResolvedValue({
      id: ORDER_ID,
      user_id: "owner-user",
      sid: "owner-sid",
      order_number: "PED-SECRET-1",
      status: "paid_refund_required",
      payment_method: "mpesa",
      gateway_transaction_id: "ws_CO_SECRET",
      amount_due_now: 4500,
      gateway_amount: null,
      gateway_currency: null,
    })

    render(
      await RefundRequiredPage({
        searchParams: Promise.resolve({ orderId: ORDER_ID }),
      }),
    )

    expect(screen.queryByText("PED-SECRET-1")).not.toBeInTheDocument()
    expect(screen.queryByText("ws_CO_SECRET")).not.toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /refund-support@/i }),
    ).toBeInTheDocument()
  })
})
