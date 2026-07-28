import { OrderItemsList } from "@components/orders/order-items"
import { OrderStatusTimeline } from "@components/orders/status-timeline"
import { getOrderById } from "@/lib/data/orders"
import { formatPrice } from "@/lib/format"
import {
  ownsOrder,
  resolveOrderCaller,
} from "@/lib/helpers/orderOwnership.server"
import Link from "next/link"
import { notFound } from "next/navigation"
import { postalAddressSchema } from "@schemas/checkout"

export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [caller, order] = await Promise.all([
    resolveOrderCaller(),
    getOrderById(id),
  ])

  if (!order || !ownsOrder(order, caller)) {
    return notFound()
  }

  const parsedAddress = postalAddressSchema.safeParse(order.shipping_address)
  const shipping = parsedAddress.success ? parsedAddress.data : null

  return (
    <div className='mx-auto max-w-3xl px-4 py-8'>
      <div className='mb-6 flex items-center justify-between'>
        <h1 className='text-2xl font-bold text-foreground'>Order Details</h1>
        <Link href='/shop' className='text-sm text-primary hover:underline'>
          Shop
        </Link>
      </div>

      {/* Order ID & Date */}
      <div className='mb-6 rounded-lg border border-border bg-muted p-4'>
        <div className='flex flex-wrap gap-4 text-sm'>
          <div>
            <span className='text-muted-foreground'>Order ID</span>
            <p className='font-mono text-foreground'>
              {order.id.slice(0, 8)}...
            </p>
          </div>
          <div>
            <span className='text-muted-foreground'>Date</span>
            <p className='text-foreground'>
              {order.created_at
                ? new Date(order.created_at).toLocaleDateString("en-KE", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : "N/A"}
            </p>
          </div>
          <div>
            <p className='text-foreground capitalize'>
              {order.payment_method ?? "N/A"}
            </p>
          </div>
          <div>
            <p className='text-xs text-muted-foreground'>Status</p>
            <p className='text-foreground capitalize'>{order.status}</p>
          </div>
        </div>
      </div>

      {/* Status Timeline */}
      <OrderStatusTimeline status={order.status} />

      {/* Main Grid */}
      <div className='grid grid-cols-1 gap-8 lg:grid-cols-3'>
        {/* Left Column: Line Items + Shipping Address */}
        <div className='flex flex-col gap-6 lg:col-span-2'>
          <OrderItemsList items={order.items} />

          {order.shipping_address && (
            <div className='rounded-3xl border border-border bg-card p-6 shadow-xs'>
              <h2 className='text-lg font-bold text-foreground mb-4'>
                Shipping Details
              </h2>
              <pre className='font-sans text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed'>
                {JSON.stringify(order.shipping_address, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Right Column: Order Summary */}
        <div className='rounded-3xl border border-border bg-card p-6 shadow-xs h-fit flex flex-col gap-4'>
          <h2 className='text-lg font-bold text-foreground border-b border-border pb-3'>
            Summary
          </h2>
          <div className='flex justify-between text-sm text-muted-foreground'>
            <span>Subtotal</span>
            <span className='font-mono font-bold text-foreground'>
              {formatPrice(order.subtotal_amount)}
            </span>
          </div>
          {order.shipping_amount > 0 && (
            <div className='flex justify-between text-sm text-muted-foreground'>
              <span>Shipping</span>
              <span className='font-mono font-bold text-foreground'>
                {formatPrice(order.shipping_amount)}
              </span>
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
        <div className='mt-6 rounded-lg border border-border bg-muted p-4'>
          <h3 className='mb-2 font-medium text-foreground'>Shipping Address</h3>
          <p className='text-sm text-muted-foreground'>
            <span className='font-semibold text-foreground'>
              {shipping.recipient_name}
            </span>
            <br />
            {shipping.road_or_street}
            <br />
            {shipping.city_or_town}, {shipping.county}
            <br />
            {shipping.recipient_phone}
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
