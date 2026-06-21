import { describe, expect, mock, test, beforeAll } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"

// ── Mocks ──────────────────────────────────────────────────────────────────

beforeAll(async () => {
  await mock.module("@data/admin", () => ({
    getAdminCustomers: mock(() =>
      Promise.resolve({
        data: [
          {
            id: "user-1",
            full_name: "Alice Smith",
            role: "customer",
            phone: "+254700000000",
            created_at: "2025-06-01T10:00:00Z",
          },
        ],
        total: 1,
        page: 1,
        totalPages: 1,
      }),
    ),
    getAdminCustomerDetail: mock(() =>
      Promise.resolve({
        profile: {
          id: "user-1",
          full_name: "Alice Smith",
          role: "customer",
          phone: "+254700000000",
          created_at: "2025-06-01T10:00:00Z",
        },
        orders: [
          {
            id: "order-1",
            status: "pending",
            total_kes: 85000,
            created_at: "2025-06-15T10:00:00Z",
          },
        ],
        wishlist: [],
      }),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("next/link", () => ({
    default: mock(({ children, href, ...props }: Record<string, unknown>) =>
      React.createElement(
        "a",
        { href: href as string, ...props },
        children as React.ReactNode,
      ),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    useRouter: () => ({ push: mock(), refresh: mock() }),
    useSearchParams: () => new URLSearchParams(),
    notFound: () => {
      throw new Error("NOT_FOUND")
    },
  }))
})

// Import AFTER mocking
const { customerColumns } =
  await import("@/app/(admin)/admin/customers/columns")
const { CustomerRoleSwitcher } =
  await import("@/app/(admin)/admin/customers/_components/customer-role-switcher")

// ── Tests ──────────────────────────────────────────────────────────────────

describe("Admin Customers", () => {
  describe("Customer Columns", () => {
    test("defines expected columns", () => {
      const columnIds = customerColumns.map(col => {
        const c = col as { accessorKey?: string; id?: string }
        return c.accessorKey ?? c.id
      })
      expect(columnIds).toContain("select")
      expect(columnIds).toContain("customer")
      expect(columnIds).toContain("role")
      expect(columnIds).toContain("phone")
    })

    test("has correct number of columns", () => {
      expect(customerColumns.length).toBe(4)
    })
  })

  describe("CustomerRoleSwitcher", () => {
    test("renders role dropdown and update button", () => {
      const html = renderToString(
        React.createElement(CustomerRoleSwitcher, {
          customerId: "user-1",
          currentRole: "customer",
        }),
      )

      expect(html).toContain("Role Management")
      expect(html).toContain("Customer")
      expect(html).toContain("Update Role")
    })
  })
})
