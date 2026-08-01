import Link from "next/link"
import { notFound } from "next/navigation"
import { OrderItemsList } from "@components/orders/order-items"
import { OrderStatusTimeline } from "@components/orders/status-timeline"
import { formatPrice } from "@/lib/format"
import { requireAuth } from "@lib/auth"
import { getOrderById } from "@/lib/data/orders"
import { postalAddressSchema } from "@schemas/checkout"

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requireAuth()
  const { id } = await params

  const order = await getOrderById(id)

  if (!order) notFound()
  if (order.user_id !== user.id) notFound()

  const createdAt = (() => {
    if (!order.created_at) return null

    const date = new Date(order.created_at)

    return Number.isNaN(date.getTime()) ? null : date
  })()

  const parsedAddress = postalAddressSchema.safeParse(order.shipping_address)
  const shipping = parsedAddress.success ? parsedAddress.data : null

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex items-center justify-between'>
        <h1 className='text-2xl font-bold text-foreground'>Order Details</h1>
        <Link
          href='/account/orders'
          className='text-sm text-primary hover:underline'
        >
          Back to Orders
        </Link>
      </div>

      {/* Order ID & Date */}
      <div className='rounded-lg border border-border bg-card p-4'>
        <div className='grid gap-4 sm:grid-cols-2 text-sm'>
          <div>
            <span className='text-muted-foreground'>Order ID: </span>
            <span className='font-mono font-semibold text-foreground'>
              {order.id}
            </span>
          </div>
          <div className='sm:text-right'>
            <span className='text-muted-foreground'>Date: </span>
            <span className='font-semibold text-foreground'>
              {createdAt
                ? createdAt.toLocaleDateString("en-KE", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : ""}
            </span>
          </div>
        </div>
      </div>

      {/* Timeline Status */}
      <div className='rounded-lg border border-border bg-card p-4'>
        <h3 className='mb-4 font-medium text-foreground'>Order Progress</h3>
        <OrderStatusTimeline status={order.status} />
      </div>

      {/* Main Order Split */}
      <div className='grid gap-6 md:grid-cols-3'>
        {/* Left: Items (2/3 width) */}
        <div className='md:col-span-2 flex flex-col gap-4'>
          <div className='rounded-lg border border-border bg-card p-4'>
            <h3 className='mb-4 font-medium text-foreground'>Items</h3>
            <OrderItemsList items={order.items} />
          </div>
        </div>

        {/* Right: Payment Ledger Summary (1/3 width) */}
        <div className='rounded-lg border border-border bg-card p-4 flex flex-col gap-3 h-fit'>
          <h3 className='font-medium text-foreground border-b border-border pb-2'>
            Payment Ledger
          </h3>
          <div className='flex justify-between text-sm text-muted-foreground'>
            <span>Payment Method</span>
            <span className='font-semibold uppercase text-foreground'>
              {order.payment_method}
            </span>
          </div>
          {order.gateway_transaction_id && (
            <div className='flex justify-between text-sm text-muted-foreground'>
              <span>Reference Code</span>
              <span className='font-mono font-semibold text-foreground'>
                {order.gateway_transaction_id}
              </span>
            </div>
          )}
          <div className='flex justify-between text-sm text-muted-foreground pt-2 border-t border-border/50'>
            <span>Subtotal</span>
            <span>{formatPrice(order.subtotal_amount)}</span>
          </div>
          {order.shipping_amount !== null && order.shipping_amount > 0 && (
            <div className='flex justify-between text-sm text-muted-foreground'>
              <span>Shipping Fee</span>
              <span>{formatPrice(order.shipping_amount)}</span>
            </div>
          )}
          <div className='flex justify-between font-semibold text-foreground border-t border-border pt-1 mt-1'>
            <span>Total</span>
            <span>{formatPrice(order.total_amount)}</span>
          </div>
          {order.amount_due_now < order.total_amount && (
            <>
              <div className='flex justify-between text-primary'>
                <span>Deposit Paid</span>
                <span>{formatPrice(order.amount_due_now)}</span>
              </div>
              <div className='flex justify-between text-warning'>
                <span>Balance Due</span>
                <span>{formatPrice(order.balance_due)}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Shipping Address */}
      {shipping && (
        <div className='rounded-lg border border-border bg-card p-4'>
          <h3 className='mb-2 font-medium text-foreground'>Shipping Address</h3>
          <p className='text-sm text-muted-foreground'>
            <span className='font-semibold text-foreground'>
              {shipping.recipient_name}
            </span>
            <br />
            {shipping.building_name}, {shipping.house_or_office_number}
            {shipping.road_or_street ? `, ${shipping.road_or_street}` : ""}
            <br />
            {shipping.estate_or_suburb}, {shipping.city_or_town}
            {shipping.county ? `, ${shipping.county}` : ""}
            <br />
            {shipping.recipient_phone}
            {shipping.alternative_phone
              ? ` / ${shipping.alternative_phone}`
              : ""}
            <br />
            <span className='text-xs text-muted-foreground/80'>
              Nearest Landmark: {shipping.landmark}
            </span>
          </p>
        </div>
      )}
    </div>
  )
}
