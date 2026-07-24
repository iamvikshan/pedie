import { beforeAll, describe, expect, mock, test } from "bun:test"
import { renderToString } from "react-dom/server"
import type { OrderCaller } from "@lib/order-ownership"

const confirmedReceipt = {
  order: {
    id: "11111111-1111-4111-8111-111111111111",
    order_number: "PEDIE-123",
    bag_type: "standard",
    discount_code: null,
    discount_value: 0,
    status: "processing",
    payment_method: "paypal",
    created_at: "2026-07-23T00:00:00Z",
    updated_at: "2026-07-23T00:00:00Z",
    customer_id: null,
    customer_email: "buyer@example.com",
    customer_first_name: "Amina",
    customer_last_name: "Buyer",
    customer_phone: "254712345678",
    customer_avatar_url: null,
    shipping_address: {
      recipient_name: "Amina Buyer",
      recipient_phone: "254712345678",
      building_name: "House 1",
      house_or_office_number: "1",
      road_or_street: "Market Road",
      estate_or_suburb: "Westlands",
      city_or_town: "Nairobi",
      county: "Nairobi",
      landmark: "Mall",
      alternative_phone: "",
    },
    billing_address: null,
    subtotal: 2500,
    shipping_cost: 0,
    amount_due_now: 2500,
    balance_due: 0,
    total_due: 2500,
  },
  items: [
    {
      id: "22222222-2222-4222-8222-222222222222",
      order_id: "11111111-1111-4111-8111-111111111111",
      offer_id: "33333333-3333-4333-8333-333333333333",
      order_quantity: 1,
      unit_price: 2500,
      total_price: 2500,
      product_name: "Phone",
      offer_images: [],
      sku: "PHONE-1",
    },
  ],
}

beforeAll(async () => {
  await mock.module("@data/orders", () => ({
    getConfirmedOrder: mock((orderId: string, _caller?: OrderCaller) => {
      if (orderId === "preorder-123") {
        return Promise.resolve({
          ...confirmedReceipt,
          order: {
            ...confirmedReceipt.order,
            id: "preorder-123",
            bag_type: "preorder",
            amount_due_now: 10000,
            balance_due: 90000,
            total_due: 100000,
          },
        })
      }
      return Promise.resolve(confirmedReceipt)
    }),
    getOrderSeoJsonLd: mock(() => Promise.resolve(null)),
  }))
  await mock.module("@lib/auth", () => ({
    getUser: mock(() => Promise.resolve(null)),
  }))
  await mock.module("@lib/seo/structuredData", () => ({
    getSeoHtml: mock(() => null),
  }))
  await mock.module("next/navigation", () => ({
    redirect: mock(() => {
      throw new Error("unexpected redirect")
    }),
    useRouter: mock(() => ({ refresh: mock() })),
  }))
  await mock.module("@lib/actions/order-claim", () => ({
    claimGuestOrders: mock(() => Promise.resolve({ success: true })),
  }))
  await mock.module("@lib/order-ownership.server", () => ({
    resolveOrderCaller: mock(() =>
      Promise.resolve({ userId: null, sessionId: null }),
    ),
    ownsOrder: () => false,
    getOrderCallerKey: () => null,
  }))
})

describe("checkout confirmation", () => {
  test("renders the persisted payment method instead of inferring from status", async () => {
    const { default: ConfirmationPage } = await import("./page")
    const html = renderToString(
      await ConfirmationPage({
        searchParams: Promise.resolve({
          orderId: "11111111-1111-4111-8111-111111111111",
        }),
      }),
    )

    expect(html).toContain("PayPal Express")
    expect(html).not.toContain("M-Pesa STK Push")
    expect(html).toContain("Payment Cleared")
    expect(html).toContain("buyer@example.com")
  })

  test("renders deposit paid and balance due breakdown for preorder orders", async () => {
    const { default: ConfirmationPage } = await import("./page")
    const html = renderToString(
      await ConfirmationPage({
        searchParams: Promise.resolve({
          orderId: "preorder-123",
        }),
      }),
    )

    expect(html).toContain("Preorder Deposit Verified")
    expect(html).toContain("Deposit Paid Now")
    expect(html).toContain("Balance Due on Delivery")
  })
})
