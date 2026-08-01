import { beforeAll, describe, expect, mock, test } from "bun:test"
import React from "react"
import {
  type ColumnDef,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { fireEvent, render, screen } from "@testing-library/react"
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
let isLoading = false
/** Calls the component makes back into refine, so the test can assert wiring. */
const calls = {
  sorters: [] as unknown[],
  filters: [] as unknown[],
  page: [] as number[],
}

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
      // Mirrors refine's real `useTableReturnType`. The previous mock returned
      // only `tableQuery`, so the moment the component read anything else —
      // pagination, filters, `result.total` — it threw on undefined rather than
      // failing an assertion. A mock narrower than the API it stands in for
      // fails for the wrong reason.
      return {
        reactTable: table,
        refineCore: {
          tableQuery: { isLoading },
          result: { data: rows, total: rows.length },
          sorters: [{ field: "created_at", order: "desc" }],
          setSorters: (v: unknown) => calls.sorters.push(v),
          filters: [],
          setFilters: (v: unknown) => calls.filters.push(v),
          currentPage: 1,
          setCurrentPage: (v: number) => calls.page.push(v),
          pageSize: 20,
          setPageSize: () => {},
          pageCount: 1,
        },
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

  test("shows the Empty primitive when there are no orders", async () => {
    rows = []
    isLoading = false
    const { OrdersList } = await import("./orders-list")
    render(<OrdersList />)

    expect(screen.getByText("No orders here")).toBeDefined()
    // The copy is filter-aware: on the unfiltered tab it explains that orders
    // arrive on checkout, rather than implying the operator filtered them out.
    expect(
      screen.getByText(/Orders will appear as soon as customers check out/),
    ).toBeDefined()
  })

  test("renders skeleton rows while the first page loads", async () => {
    rows = []
    isLoading = true
    const { OrdersList } = await import("./orders-list")
    const { container } = render(<OrdersList />)

    // The table keeps its shape while loading instead of collapsing to a single
    // "Loading orders…" cell, so the layout does not jump when data lands.
    expect(
      container.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(0)
    expect(screen.queryByText("No orders here")).toBeNull()
    isLoading = false
  })

  test("sorting a column asks refine to re-sort, not the browser", async () => {
    rows = [makeOrder({})]
    isLoading = false
    calls.sorters = []
    calls.page = []
    const { OrdersList } = await import("./orders-list")
    render(<OrdersList />)

    // Only one page of rows is in memory, so sorting client-side would silently
    // reorder just the current page. It has to go back to the server.
    fireEvent.click(screen.getByLabelText("Sort by total amount"))
    expect(calls.sorters).toEqual([[{ field: "total_amount", order: "asc" }]])
    // ...and return to page 1, or the operator lands mid-way through a new order.
    expect(calls.page).toEqual([1])
  })

  test("choosing a status tab filters server-side", async () => {
    rows = [makeOrder({})]
    isLoading = false
    calls.filters = []
    const { OrdersList } = await import("./orders-list")
    render(<OrdersList />)

    fireEvent.click(screen.getByRole("tab", { name: "Fulfilled" }))
    expect(calls.filters).toEqual([
      [{ field: "status", operator: "eq", value: "fulfilled" }],
    ])
  })
})
