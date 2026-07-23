import { beforeAll, describe, expect, mock, test } from "bun:test"
import { renderToString } from "react-dom/server"

const confirmedOrder = {
  id: "11111111-1111-4111-8111-111111111111",
  order_number: "PEDIE-123",
  discount_code: null,
  status: "processing",
  payment_method: "paypal",
  created_at: "2026-07-23T00:00:00Z",
  updated_at: "2026-07-23T00:00:00Z",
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
  discount_value: 0,
  total_due: 2500,
  customer: {
    id: null,
    email: "buyer@example.com",
    first_name: "Amina",
    last_name: "Buyer",
    phone: "254712345678",
    avatar_url: null,
  },
  items: [
    {
      id: "22222222-2222-4222-8222-222222222222",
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
    getConfirmedOrder: mock(() => Promise.resolve(confirmedOrder)),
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
  })
})
