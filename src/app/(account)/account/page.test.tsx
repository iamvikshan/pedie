import { beforeEach, describe, expect, mock, test, beforeAll } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"

/* eslint-disable @typescript-eslint/no-explicit-any */

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockRedirect = mock(() => {
  throw new Error("NEXT_REDIRECT")
})
const mockNotFound = mock(() => {
  throw new Error("NEXT_NOT_FOUND")
})

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    redirect: mockRedirect,
    notFound: mockNotFound,
    useRouter: mock(() => ({})),
    usePathname: mock(() => "/account"),
    useSearchParams: mock(() => new URLSearchParams()),
    useServerInsertedHTML: mock(() => null),
  }))
})

beforeAll(async () => {
  await mock.module("next/image", () => ({
    default: mock(
      ({
        src,
        alt,
        _fill,
        _sizes,
        _priority,
        ...props
      }: Record<string, unknown>) => {
        return React.createElement("img", {
          src: src as string,
          alt: alt as string,
          ...props,
        })
      },
    ),
  }))
})

beforeAll(async () => {
  await mock.module("next/link", () => ({
    default: mock(({ children, href, ...props }: Record<string, unknown>) => {
      return React.createElement(
        "a",
        { href: href as string, ...props },
        children as React.ReactNode,
      )
    }),
  }))
})

// Mock auth helpers
const mockGetUser = mock(() => Promise.resolve(null as any))
const mockGetProfile = mock(() => Promise.resolve(null as any))
const mockRequireAuth = mock(() => Promise.resolve(null as any))

beforeAll(async () => {
  await mock.module("@lib/auth", () => ({
    getUser: mockGetUser,
    getProfile: mockGetProfile,
    requireAuth: mockRequireAuth,
    isAdmin: mock(() => Promise.resolve(false)),
  }))
})

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() =>
      Promise.resolve({
        rpc: mock(() =>
          Promise.resolve({
            data: { devices_refurbished: 0, total_saved_kes: 0 },
            error: null,
          }),
        ),
      }),
    ),
  }))
})

// Mock orders data
const mockGetOrdersByUser = mock(() => Promise.resolve([] as any[]))
const mockGetOrderById = mock(() => Promise.resolve(null as any))

beforeAll(async () => {
  await mock.module("@data/orders", () => ({
    getOrdersByUser: mockGetOrdersByUser,
    getOrderById: mockGetOrderById,
    getTransactionForOrder: mock(() => Promise.resolve(null)),
    createOrder: mock(() =>
      Promise.resolve({ id: "order-1", status: "pending" }),
    ),
    getOrderByPaymentRef: mock(() => Promise.resolve(null)),
  }))
})

// Mock order sub-components
beforeAll(async () => {
  await mock.module("@components/orders/status-timeline", () => ({
    OrderStatusTimeline: mock(({ status }: { status: string }) =>
      React.createElement("div", { "data-testid": "status-timeline" }, status),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("@components/orders/order-items", () => ({
    OrderItemsList: mock(({ items }: { items: any[] }) =>
      React.createElement(
        "div",
        { "data-testid": "order-items" },
        `${items.length.toString()} items`,
      ),
    ),
  }))
})

// Mock @lib/constants
beforeAll(async () => {
  await mock.module("@config", () => ({
    formatKes: mock(
      (amount: number) => `KES ${amount.toLocaleString("en-KE")}`,
    ),
    calculateDeposit: mock((price: number) => Math.round(price * 0.05)),
    KES_USD_RATE: 130,
  }))
})

// Mock client-side hooks used by WishlistPage
const mockUseAuth = mock(() => ({
  user: null as { id: string; email: string } | null,
  loading: false,
  profile: null,
}))
beforeAll(async () => {
  await mock.module("@/providers/auth-provider", () => ({
    useAuth: mockUseAuth,
  }))
})

// Import components AFTER mocking
const { default: AccountDashboard } =
  await import("@/app/(account)/account/page")
const { default: OrdersListPage } =
  await import("@/app/(account)/account/orders/page")
const { default: OrderDetailPage } =
  await import("@/app/(account)/account/orders/[id]/page")
const { default: AccountLayout } =
  await import("@/app/(account)/account/layout")

// ── Helpers ────────────────────────────────────────────────────────────────

const mockUser = {
  id: "user-123",
  email: "test@example.com",
  user_metadata: {},
}

const mockProfile = {
  id: "user-123",
  full_name: "John Doe",
  first_name: "John",
  last_name: "Doe",
  role: "customer" as const,
  phone: "+254700000000",
  avatar_url: null,
  address: null,
  created_at: "2025-01-15T10:00:00Z",
  updated_at: "2025-06-01T10:00:00Z",
}

const mockOrders = [
  {
    id: "order-abc-123-def-456",
    user_id: "user-123",
    status: "pending",
    total_amount: 50000,
    subtotal_amount: 50000,
    deposit_amount: 2500,
    balance_due: 47500,
    shipping_amount: 0,
    shipping_address: {
      recipient_name: "John Doe",
      city_or_town: "Nairobi",
      county: "Nairobi County",
      building_name: "Pine Tree",
      estate_or_suburb: "Kilimani",
      house_or_office_number: "Suite 4B",
      landmark: "Yaya Center",
      recipient_phone: "0700000000",
    },
    payment_method: "mpesa",
    payment_ref: null,
    notes: null,
    created_at: "2025-06-01T10:00:00Z",
    updated_at: "2025-06-01T10:00:00Z",
  },
  {
    id: "order-xyz-789-ghi-012",
    user_id: "user-123",
    status: "delivered",
    total_amount: 120000,
    subtotal_amount: 120000,
    deposit_amount: 12000,
    balance_due: 108000,
    shipping_amount: 0,
    shipping_address: {
      recipient_name: "John Doe",
      city_or_town: "Mombasa",
      county: "Mombasa County",
      building_name: "Coral Block",
      estate_or_suburb: "Nyali",
      house_or_office_number: "Apt 22",
      landmark: "Nyali Mall",
      recipient_phone: "0711111111",
    },
    payment_method: "paypal",
    payment_ref: "PAY-REF-123",
    notes: null,
    created_at: "2025-05-01T10:00:00Z",
    updated_at: "2025-05-15T10:00:00Z",
  },
]

const mockOrderWithItems = {
  ...mockOrders[0],
  items: [
    {
      id: "item-1",
      order_id: "order-abc-123-def-456",
      listing_id: "PD-ABC12",
      unit_price: 50000,
      deposit_amount: 2500,
      created_at: "2025-06-01T10:00:00Z",
    },
  ],
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe("Account Pages", () => {
  beforeEach(() => {
    mockGetUser.mockReset()
    mockGetProfile.mockReset()
    mockRequireAuth.mockReset()
    mockGetOrdersByUser.mockReset()
    mockGetOrderById.mockReset()
    mockRedirect.mockClear()
    mockNotFound.mockClear()
  })

  describe("Account Layout", () => {
    test("redirects to signin if not authenticated", () => {
      mockRequireAuth.mockImplementation(() => {
        throw new Error("NEXT_REDIRECT")
      })

      expect(
        AccountLayout({
          children: React.createElement("div", null, "content"),
        }),
      ).rejects.toThrow("NEXT_REDIRECT")
    })

    test("renders layout with sidebar navigation when authenticated", async () => {
      mockRequireAuth.mockResolvedValue(mockUser)

      const element = await AccountLayout({
        children: React.createElement("div", null, "page-content"),
      })
      const html = renderToString(element)

      expect(html).toContain("Dashboard")
      expect(html).toContain("Orders")
      expect(html).toContain("/account")
      expect(html).toContain("/account/orders")
      expect(html).toContain("page-content")
    })
  })

  describe("Account Dashboard", () => {
    test("renders welcome message with user name", async () => {
      mockGetProfile.mockResolvedValue(mockProfile)
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrdersByUser.mockResolvedValue(mockOrders)

      const element = await AccountDashboard()
      const html = renderToString(element)

      expect(html).toContain("John Doe")
    })

    test("renders order stats", async () => {
      mockGetProfile.mockResolvedValue(mockProfile)
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrdersByUser.mockResolvedValue(mockOrders)

      const element = await AccountDashboard()
      const html = renderToString(element)

      // Should show total order count
      expect(html).toContain("2")
    })

    test("shows member since date", async () => {
      mockGetProfile.mockResolvedValue(mockProfile)
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrdersByUser.mockResolvedValue([])

      const element = await AccountDashboard()
      const html = renderToString(element)

      expect(html).toContain("2025")
    })

    test("shows admin dashboard link for admins", async () => {
      const adminProfile = { ...mockProfile, role: "admin" as const }
      mockGetProfile.mockResolvedValue(adminProfile)
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrdersByUser.mockResolvedValue([])

      const element = await AccountDashboard()
      const html = renderToString(element)

      expect(html).toContain("/admin")
      expect(html).toContain("Admin Dashboard")
    })

    test("does not show admin link for customers", async () => {
      mockGetProfile.mockResolvedValue(mockProfile)
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrdersByUser.mockResolvedValue([])

      const element = await AccountDashboard()
      const html = renderToString(element)

      expect(html).not.toContain("/admin")
    })

    test("shows quick links", async () => {
      mockGetProfile.mockResolvedValue(mockProfile)
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrdersByUser.mockResolvedValue([])

      const element = await AccountDashboard()
      const html = renderToString(element)

      expect(html).toContain("/account/orders")
    })
  })

  describe("Orders List Page", () => {
    test("renders list of orders", async () => {
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrdersByUser.mockResolvedValue(mockOrders)

      const element = await OrdersListPage()
      const html = renderToString(element)

      // Order IDs (truncated)
      expect(html).toContain("order-ab")
      expect(html).toContain("order-xy")
      // Status
      expect(html).toContain("pending")
      expect(html).toContain("delivered")
      // Totals
      expect(html).toContain("50,000")
      expect(html).toContain("120,000")
      // Payment methods
      expect(html).toContain("mpesa")
      expect(html).toContain("paypal")
    })

    test("renders empty state when no orders", async () => {
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrdersByUser.mockResolvedValue([])

      const element = await OrdersListPage()
      const html = renderToString(element)

      expect(html).toContain("No orders")
    })

    test("links to order detail pages", async () => {
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrdersByUser.mockResolvedValue(mockOrders)

      const element = await OrdersListPage()
      const html = renderToString(element)

      expect(html).toContain("/account/orders/order-abc-123-def-456")
      expect(html).toContain("/account/orders/order-xyz-789-ghi-012")
    })
  })

  describe("Order Detail Page", () => {
    test("renders order details for owner", async () => {
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrderById.mockResolvedValue(mockOrderWithItems)

      const params = Promise.resolve({ id: "order-abc-123-def-456" })
      const element = await OrderDetailPage({ params })
      const html = renderToString(element)

      expect(html).toContain("order-ab")
      expect(html).toContain("status-timeline")
      expect(html).toContain("order-items")
    })

    test("calls notFound for non-existent order", () => {
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrderById.mockResolvedValue(null)

      const params = Promise.resolve({ id: "nonexistent" })
      expect(OrderDetailPage({ params })).rejects.toThrow("NEXT_NOT_FOUND")
    })

    test("calls notFound if user does not own the order", () => {
      const otherUserOrder = {
        ...mockOrderWithItems,
        user_id: "other-user-456",
      }
      mockRequireAuth.mockResolvedValue(mockUser)
      mockGetOrderById.mockResolvedValue(otherUserOrder)

      const params = Promise.resolve({ id: "order-abc-123-def-456" })
      expect(OrderDetailPage({ params })).rejects.toThrow("NEXT_NOT_FOUND")
    })
  })
})
