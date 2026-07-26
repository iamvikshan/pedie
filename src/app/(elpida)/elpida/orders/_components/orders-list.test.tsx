import { beforeAll, describe, expect, mock, test } from "bun:test"
import React from "react"
import {
  type ColumnDef,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { render, screen } from "@testing-library/react"
import { formatPrice } from "@lib/format"
import type { PublicOrdersRow } from "@schemas/supazod"

// A full order row so the fixture stays honest against the supazod schema — if a
// column is renamed/removed at the DB, this stops compiling.
function makeOrder(over: Partial<PublicOrdersRow>): PublicOrdersRow {
  return {
    amount_due_now: 0,
    bag_type: "standard",
    balance_due: 0,
    billing_address: null,
    contact_email: "buyer@example.com",
    contact_phone: null,
    created_at: "2026-07-26T00:00:00Z",
    currency: "KES",
    discount_amount: 0,
    discount_code: null,
    discount_id: null,
    gateway_amount: null,
    gateway_currency: null,
    gateway_transaction_id: null,
    id: "order-1",
    kes_usd_rate: null,
    order_number: "PED-0001",
    payment_metadata: null,
    payment_method: "mpesa",
    shipping_address: null,
    shipping_amount: 0,
    sid: null,
    status: "fulfilled",
    subtotal_amount: 0,
    total_amount: 12500,
    updated_at: "2026-07-26T00:00:00Z",
    user_id: null,
    ...over,
  }
}

let rows: PublicOrdersRow[] = []

// Mock Refine's useTable to drive a real TanStack table over local fixtures, so
// the test exercises the actual columns/rendering without a data provider.
beforeAll(async () => {
  await mock.module("next/link", () => ({
    default: ({
      href,
      children,
      ...props
    }: {
      href: string
      children: React.ReactNode
    }) => React.createElement("a", { href, ...props }, children),
  }))
  await mock.module("@refinedev/react-table", () => ({
    useTable: (props: { columns: ColumnDef<PublicOrdersRow>[] }) => {
      const table = useReactTable<PublicOrdersRow>({
        data: rows,
        columns: props.columns,
        getCoreRowModel: getCoreRowModel(),
      })
      return {
        reactTable: table,
        refineCore: { tableQuery: { isLoading: false } },
      }
    },
  }))
})

describe("OrdersList", () => {
  test("renders order rows with formatted total and status", async () => {
    rows = [makeOrder({ order_number: "PED-0001", total_amount: 12500 })]
    const { OrdersList } = await import("./orders-list")
    render(<OrdersList />)

    expect(screen.getByText("Order")).toBeDefined()
    expect(screen.getByText("Total")).toBeDefined()
    expect(screen.getByText(formatPrice(12500))).toBeDefined()
    expect(screen.getByText("fulfilled")).toBeDefined()
    // The order number links into the detail route (greptile: detail was
    // otherwise unreachable from the list).
    const orderLink = screen.getByText("PED-0001").closest("a")
    expect(orderLink?.getAttribute("href")).toBe("/elpida/orders/order-1")
  })

  test("shows an empty state when there are no orders", async () => {
    rows = []
    const { OrdersList } = await import("./orders-list")
    render(<OrdersList />)

    expect(screen.getByText("No orders yet.")).toBeDefined()
  })
})
