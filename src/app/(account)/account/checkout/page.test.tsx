import { beforeEach, describe, expect, mock, test, beforeAll } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockPush = mock(() => {
  /* noop */
})
const mockUseAuth = mock(() => ({
  user: null as { id: string; email: string } | null,
  loading: false,
}))

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    useRouter: () => ({ push: mockPush }),
    usePathname: mock(() => "/checkout"),
    useSearchParams: mock(() => new URLSearchParams()),
    redirect: mock(() => {
      throw new Error("NEXT_REDIRECT")
    }),
    notFound: mock(() => {
      throw new Error("NEXT_NOT_FOUND")
    }),
  }))
})

beforeAll(async () => {
  await mock.module("@/providers/auth-provider", () => ({
    useAuth: () => mockUseAuth(),
    AuthProvider: ({ children }: { children: React.ReactNode }) =>
      React.createElement("div", null, children),
  }))
})

beforeAll(async () => {
  await mock.module("@lib/format/price", () => ({
    formatKes: mock(
      (amount: number) => `KES ${amount.toLocaleString("en-KE")}`,
    ),
  }))
  await mock.module("@lib/utils/pricing", () => ({
    calculateDeposit: mock((price: number) => Math.round(price * 0.05)),
    KES_USD_RATE: 130,
  }))
})

beforeAll(async () => {
  await mock.module("@components/checkout/checkout-steps", () => ({
    CheckoutSteps: mock(() =>
      React.createElement("div", { "data-testid": "checkout-steps" }),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("@components/checkout/shipping-form", () => ({
    ShippingForm: mock(() =>
      React.createElement("div", { "data-testid": "shipping-form" }),
    ),
    validateKenyanPhone: mock((phone: string) => {
      const cleaned = phone.replace(/[\s-]/g, "")
      return /^(\+?254|0)(7|1)\d{8}$/.test(cleaned)
    }),
  }))
})

beforeAll(async () => {
  await mock.module("@components/checkout/payment-selector", () => ({
    PaymentSelector: mock(() =>
      React.createElement("div", { "data-testid": "payment-selector" }),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("@components/checkout/mpesa-payment", () => ({
    MpesaPayment: mock(() =>
      React.createElement("div", { "data-testid": "mpesa-payment" }),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("@components/checkout/paypal-payment", () => ({
    PaypalPayment: mock(() =>
      React.createElement("div", { "data-testid": "paypal-payment" }),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("@components/ui/button", () => ({
    Button: mock(({ children, ...props }: Record<string, unknown>) =>
      React.createElement("button", props, children as React.ReactNode),
    ),
  }))
})

// Import AFTER mocking
const { default: CheckoutPage } =
  await import("@/app/(account)/account/checkout/page")

// ── Tests ──────────────────────────────────────────────────────────────────

describe("CheckoutPage (auth gate)", () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockUseAuth.mockReset()
  })

  test("redirects to signin when not authenticated and not loading", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false })

    const html = renderToString(React.createElement(CheckoutPage))
    expect(html).toContain("Redirecting to sign in")
  })

  test("shows checkout content when authenticated", () => {
    mockUseAuth.mockReturnValue({
      user: { id: "user-123", email: "test@example.com" },
      loading: false,
    })

    const html = renderToString(React.createElement(CheckoutPage))
    // When authenticated with empty cart, shows empty bag message
    expect(html).toContain("Your bag is empty")
  })
})
