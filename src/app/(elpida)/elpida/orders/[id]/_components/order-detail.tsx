"use client"

import { useList, useShow } from "@refinedev/core"
import { IconArrowLeft } from "@tabler/icons-react"
import { Badge } from "@components/ui/badge"
import Link from "next/link"
import { buttonVariants } from "@components/ui/button-variants"
import { Card, CardContent, CardHeader, CardTitle } from "@components/ui/card"
import { Separator } from "@components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@components/ui/table"
import { formatPrice } from "@lib/format"
import {
  publicVwOrderItemsRowSchema,
  publicVwOrderReceiptsRowSchema,
} from "@schemas/supazod"
import { OrderStatusForm } from "./order-status-form"

// Refine's BaseRecord requires a non-null id, but the supazod view schemas type
// id as nullable (Postgres views can't declare NOT NULL). Re-derive each row
// type straight off its supazod schema with the id unwrapped — no hand-written
// field shapes, still single-source-of-truth.
const orderReceiptSchema = publicVwOrderReceiptsRowSchema.extend({
  id: publicVwOrderReceiptsRowSchema.shape.id.unwrap(),
})
const orderItemSchema = publicVwOrderItemsRowSchema.extend({
  id: publicVwOrderItemsRowSchema.shape.id.unwrap(),
})
type OrderReceipt = ReturnType<typeof orderReceiptSchema.parse>
type OrderItem = ReturnType<typeof orderItemSchema.parse>

// shipping_address / billing_address are untyped Json at the DB, so read them
// defensively — no invented schema, just best-effort extraction of the fields
// the storefront tends to write.
function addressLines(value: unknown): string[] {
  if (!value || typeof value !== "object") return []
  const record = value as Record<string, unknown>
  const pick = (...keys: string[]): string | undefined => {
    for (const key of keys) {
      const candidate = record[key]
      if (typeof candidate === "string" && candidate.trim()) {
        return candidate.trim()
      }
    }
    return undefined
  }
  const cityLine = [
    pick("city", "town"),
    pick("county", "state", "region"),
    pick("postalCode", "postal_code", "zip"),
  ]
    .filter(Boolean)
    .join(", ")
  return [
    pick("recipientName", "recipient_name", "name"),
    pick("line1", "addressLine1", "street", "address"),
    pick("line2", "addressLine2"),
    cityLine || undefined,
    pick("country"),
    pick("phone", "phoneNumber", "contactPhone"),
  ].filter((line): line is string => Boolean(line))
}

function formatDateTime(value: string | null): string {
  if (!value) return "—"
  return new Date(value).toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function money(value: number | null | undefined): string {
  return formatPrice(value ?? 0)
}

function SummaryRow({
  label,
  value,
  emphasis,
}: {
  label: string
  value: string
  emphasis?: boolean
}) {
  return (
    <div className='flex items-center justify-between text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span
        className={
          emphasis ? "font-mono font-semibold text-foreground" : "font-mono"
        }
      >
        {value}
      </span>
    </div>
  )
}

export function OrderDetail({ id }: { id: string }) {
  const { result: order, query } = useShow<OrderReceipt>({
    resource: "vw_order_receipts",
    id,
  })
  const { result: itemsResult, query: itemsQuery } = useList<OrderItem>({
    resource: "vw_order_items",
    filters: [{ field: "order_id", operator: "eq", value: id }],
    pagination: { mode: "off" },
  })

  const backLink = (
    <Link
      href='/elpida/orders'
      className={buttonVariants({ variant: "ghost", size: "sm" })}
    >
      <IconArrowLeft />
      Orders
    </Link>
  )

  if (query.isLoading) {
    return (
      <div className='mx-auto max-w-5xl space-y-6'>
        {backLink}
        <p className='text-sm text-muted-foreground'>Loading order…</p>
      </div>
    )
  }

  if (!order) {
    return (
      <div className='mx-auto max-w-5xl space-y-6'>
        {backLink}
        <p className='text-sm text-muted-foreground'>
          This order could not be found, or you do not have access to it.
        </p>
      </div>
    )
  }

  const customerName = [order.customer_first_name, order.customer_last_name]
    .filter(Boolean)
    .join(" ")
    .trim()
  const shipping = addressLines(order.shipping_address)
  const billing = addressLines(order.billing_address)
  const lineItems = itemsResult.data

  return (
    <div className='mx-auto max-w-5xl space-y-6'>
      {backLink}

      <header className='flex flex-wrap items-start justify-between gap-4'>
        <div className='space-y-1'>
          <h1 className='font-heading text-3xl font-extrabold tracking-tight text-foreground'>
            <span className='font-mono'>{order.order_number ?? "—"}</span>
          </h1>
          <p className='text-sm text-muted-foreground'>
            Placed {formatDateTime(order.created_at)} · Updated{" "}
            {formatDateTime(order.updated_at)}
          </p>
        </div>
        <OrderStatusForm id={id} currentStatus={order.status} />
      </header>

      <div className='grid gap-6 md:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle>Customer</CardTitle>
          </CardHeader>
          <CardContent className='space-y-2 text-sm'>
            <p className='font-medium text-foreground'>
              {customerName || "Guest customer"}
            </p>
            <p className='text-muted-foreground'>
              {order.customer_email ?? "No email on file"}
            </p>
            <p className='text-muted-foreground'>
              {order.customer_phone ?? "No phone on file"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment</CardTitle>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='flex items-center justify-between text-sm'>
              <span className='text-muted-foreground'>Method</span>
              <Badge variant='outline' className='uppercase'>
                {order.payment_method ?? "—"}
              </Badge>
            </div>
            <Separator />
            <SummaryRow label='Subtotal' value={money(order.subtotal)} />
            {order.discount_value ? (
              <SummaryRow
                label={
                  order.discount_code
                    ? `Discount (${order.discount_code})`
                    : "Discount"
                }
                value={`-${money(order.discount_value)}`}
              />
            ) : null}
            <SummaryRow label='Shipping' value={money(order.shipping_cost)} />
            <Separator />
            <SummaryRow label='Total' value={money(order.total_due)} emphasis />
            <SummaryRow label='Paid now' value={money(order.amount_due_now)} />
            <SummaryRow label='Balance due' value={money(order.balance_due)} />
          </CardContent>
        </Card>
      </div>

      <div className='grid gap-6 md:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle>Shipping address</CardTitle>
          </CardHeader>
          <CardContent className='text-sm text-muted-foreground'>
            {shipping.length > 0 ? (
              <address className='not-italic'>
                {shipping.map(line => (
                  <span key={line} className='block'>
                    {line}
                  </span>
                ))}
              </address>
            ) : (
              "No shipping address on file."
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Billing address</CardTitle>
          </CardHeader>
          <CardContent className='text-sm text-muted-foreground'>
            {billing.length > 0 ? (
              <address className='not-italic'>
                {billing.map(line => (
                  <span key={line} className='block'>
                    {line}
                  </span>
                ))}
              </address>
            ) : (
              "Same as shipping, or none on file."
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Line items</CardTitle>
        </CardHeader>
        <CardContent className='px-0'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className='text-right'>Qty</TableHead>
                <TableHead className='text-right'>Unit</TableHead>
                <TableHead className='text-right'>Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lineItems.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className='py-10 text-center text-sm text-muted-foreground'
                  >
                    {itemsQuery.isLoading
                      ? "Loading line items…"
                      : "No line items on this order."}
                  </TableCell>
                </TableRow>
              ) : (
                lineItems.map(item => (
                  <TableRow key={item.id}>
                    <TableCell className='font-medium text-foreground'>
                      {item.product_name ?? "Unknown product"}
                    </TableCell>
                    <TableCell className='font-mono text-muted-foreground'>
                      {item.sku ?? "—"}
                    </TableCell>
                    <TableCell className='text-right font-mono'>
                      {item.order_quantity ?? 0}
                    </TableCell>
                    <TableCell className='text-right font-mono'>
                      {money(item.unit_price)}
                    </TableCell>
                    <TableCell className='text-right font-mono'>
                      {money(item.total_price)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
