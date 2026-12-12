import { afterEach, describe, expect, test } from "bun:test"

const ordersSpecifier = "./orders?isolated"
const {
  addOrderItem,
  applyCoupon,
  cancelOrder,
  claimGuestOrders,
  removeOrderItem,
  resendPaymentReceipt,
  submitOrder,
  updateDraftContact,
  updateDraftShipping,
} = (await import(ordersSpecifier)) as typeof import("./orders")

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

function stubFetch(fn: () => Promise<Response>) {
  globalThis.fetch = Object.assign(fn, {
    preconnect: originalFetch.preconnect,
  })
}

function mockJsonResponse(status: number, body: unknown) {
  stubFetch(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  )
}

describe("orders API client", () => {
  test("exports all order client operations", () => {
    expect(typeof addOrderItem).toBe("function")
    expect(typeof removeOrderItem).toBe("function")
    expect(typeof updateDraftContact).toBe("function")
    expect(typeof updateDraftShipping).toBe("function")
    expect(typeof applyCoupon).toBe("function")
    expect(typeof submitOrder).toBe("function")
    expect(typeof cancelOrder).toBe("function")
    expect(typeof claimGuestOrders).toBe("function")
    expect(typeof resendPaymentReceipt).toBe("function")
  })

  test("returns success on 2xx action responses", async () => {
    mockJsonResponse(200, { success: true })
    expect(await addOrderItem("offer-1", 2)).toEqual({ success: true })
    expect(await applyCoupon("ord-1", "SAVE10")).toEqual({ success: true })
    expect(await cancelOrder("ord-1")).toEqual({ success: true })
    expect(await claimGuestOrders()).toEqual({ success: true })
    expect(await resendPaymentReceipt("ord-1")).toEqual({ success: true })
  })

  test("surfaces server error and retryAfterSeconds on failed action responses", async () => {
    mockJsonResponse(429, {
      error: "Too many requests",
      retryAfterSeconds: 45,
    })
    expect(await addOrderItem("offer-1")).toEqual({
      success: false,
      error: "Too many requests",
      retryAfterSeconds: 45,
    })

    mockJsonResponse(400, {})
    expect(await applyCoupon("ord-1", "BAD")).toEqual({
      success: false,
      error: "Unable to apply coupon. Please try again.",
    })
  })

  test("falls back cleanly when action request rejects", async () => {
    stubFetch(() => Promise.reject(new Error("Network down")))
    expect(await removeOrderItem("item-1")).toEqual({
      success: false,
      error: "Failed to remove item from bag.",
    })
  })

  test("submitOrder returns orderId on success and handles missing orderId or failures", async () => {
    mockJsonResponse(200, { orderId: "ord-123" })
    expect(await submitOrder("ord-123")).toEqual({
      success: true,
      orderId: "ord-123",
    })

    mockJsonResponse(200, {})
    expect(await submitOrder("ord-123")).toEqual({
      success: false,
      error: "Failed to submit order.",
    })

    mockJsonResponse(400, { error: "Shipping address is required." })
    expect(await submitOrder("ord-123")).toEqual({
      success: false,
      error: "Shipping address is required.",
    })

    stubFetch(() => Promise.reject(new Error("Offline")))
    expect(await submitOrder("ord-123")).toEqual({
      success: false,
      error: "An unexpected error occurred.",
    })
  })
})
