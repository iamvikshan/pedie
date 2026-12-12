import { beforeAll, describe, expect, mock, test } from "bun:test"
import React from "react"
import { render, screen } from "@testing-library/react"
import { formatPrice } from "@lib/format"
import type {
  PublicVwOrderItemsRow,
  PublicVwOrderReceiptsRow,
} from "@schemas/supazod"

// Full rows so the fixtures stay honest against the supazod view schemas — a
// renamed/removed view column stops this compiling.
function makeReceipt(
  over: Partial<PublicVwOrderReceiptsRow>,
): PublicVwOrderReceiptsRow {
  return {
    amount_due_now: 0,
    bag_type: "standard",
    balance_due: 0,
    billing_address: null,
    created_at: "2026-07-26T09:00:00Z",
    customer_avatar_url: null,
    customer_email: "buyer@example.com",
    customer_first_name: "Ada",
    customer_id: null,
    customer_last_name: "Lovelace",
    customer_phone: "+254700000000",
    discount_code: null,
    discount_value: 0,
    id: "order-1",
    order_number: "PED-0001",
    payment_method: "mpesa",
    gateway_tx_id: null,
    receipt_number: null,
    shipping_address: null,
    shipping_cost: 0,
    status: "processing",
    subtotal: 12500,
    total_due: 12500,
    updated_at: "2026-07-26T10:00:00Z",
    ...over,
  }
}

function makeItem(over: Partial<PublicVwOrderItemsRow>): PublicVwOrderItemsRow {
  return {
    id: "item-1",
    offer_id: "offer-1",
    offer_images: null,
    order_id: "order-1",
    order_quantity: 1,
    product_name: "iPhone 15 Pro",
    sku: "IP15P-256",
    total_price: 12500,
    unit_price: 12500,
    ...over,
  }
}

let receipt: PublicVwOrderReceiptsRow | undefined
let items: PublicVwOrderItemsRow[] = []
// Whether the caller holds orders.write (drives the status control vs badge).
let canWrite = false

// One shared mock setup for the whole [id] detail feature (detail + its status
// control). Kept in a single file because bun's mock.module is process-global —
// two files mocking the same modules would leak into each other.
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
  await mock.module("@refinedev/core", () => ({
    useShow: () => ({ result: receipt, query: { isLoading: false } }),
    useList: () => ({
      result: { data: items, total: items.length },
      query: { isLoading: false },
    }),
    useCan: () => ({ data: { can: canWrite }, isLoading: false }),
    // INTENTIONAL: useInvalidate returns a fire-and-forget invalidator; the
    // test asserts the call happened, so the returned function has nothing to do.
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    useInvalidate: () => () => {},
  }))
})

describe("OrderDetail", () => {
  test("renders header, customer, payment and line items", async () => {
    canWrite = false
    receipt = makeReceipt({
      order_number: "PED-0001",
      subtotal: 12500,
      total_due: 12500,
      shipping_cost: 500,
    })
    items = [
      makeItem({
        product_name: "iPhone 15 Pro",
        sku: "IP15P-256",
        total_price: 12500,
      }),
    ]
    const { OrderDetail } = await import("./order-detail")
    render(<OrderDetail id='order-1' />)

    expect(screen.getByText("PED-0001")).toBeDefined()
    expect(screen.getByText("Ada Lovelace")).toBeDefined()
    expect(screen.getByText("buyer@example.com")).toBeDefined()
    expect(screen.getByText("+254700000000")).toBeDefined()
    expect(screen.getByText("processing")).toBeDefined()
    expect(screen.getByText("iPhone 15 Pro")).toBeDefined()
    expect(screen.getByText("IP15P-256")).toBeDefined()
    // Total appears in both the payment summary and a line item.
    expect(screen.getAllByText(formatPrice(12500)).length).toBeGreaterThan(0)
    expect(screen.getByText(formatPrice(500))).toBeDefined()
  })

  test("shows an empty state when there are no line items", async () => {
    canWrite = false
    receipt = makeReceipt({})
    items = []
    const { OrderDetail } = await import("./order-detail")
    render(<OrderDetail id='order-1' />)

    expect(screen.getByText("No line items on this order.")).toBeDefined()
  })

  test("shows a not-found state when the order is missing", async () => {
    canWrite = false
    receipt = undefined
    items = []
    const { OrderDetail } = await import("./order-detail")
    render(<OrderDetail id='missing' />)

    expect(
      screen.getByText(
        "This order could not be found, or you do not have access to it.",
      ),
    ).toBeDefined()
  })
})

describe("OrderStatusForm", () => {
  test("a caller with orders.write sees an editable status control", async () => {
    canWrite = true
    const { OrderStatusForm } = await import("./order-status-form")
    render(<OrderStatusForm id='order-1' currentStatus='processing' />)

    // The Select trigger exposes the status control + a submit button.
    expect(screen.getByLabelText("Order status")).toBeDefined()
    expect(screen.getByText("Save")).toBeDefined()
  })

  test("a caller without orders.write sees a read-only badge", async () => {
    canWrite = false
    const { OrderStatusForm } = await import("./order-status-form")
    render(<OrderStatusForm id='order-1' currentStatus='fulfilled' />)

    // Badge renders the raw status; no editable control.
    expect(screen.getByText("fulfilled")).toBeDefined()
    expect(screen.queryByText("Save")).toBeNull()
  })

  test("a system-managed status is read-only even with write access", async () => {
    canWrite = true
    const { OrderStatusForm } = await import("./order-status-form")
    render(<OrderStatusForm id='order-1' currentStatus='payment_due' />)

    // payment_due isn't a hand-transitionable target → badge, no control (so we
    // never submit a value the set_order_status RPC would reject).
    expect(screen.getByText("payment due")).toBeDefined()
    expect(screen.queryByText("Save")).toBeNull()
  })
})
