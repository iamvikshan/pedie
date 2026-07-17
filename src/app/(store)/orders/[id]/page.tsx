import { OrderItemsList } from "@components/orders/order-items"
import { OrderStatusTimeline } from "@components/orders/status-timeline"
import { formatPrice } from "@/lib/format"
import { getUser } from "@lib/auth"
import { getOrderById, getTransactionForOrder } from "@/lib/data/orders"
import Link from "next/link"
import { notFound } from "next/navigation"
import { shippingAddressSchema } from "@/app/(checkout)/checkout/_components/shipping-form"

export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await getUser()
  const { id } = await params

  // Parallel fetch Order and its associated Transaction
  const [order, transaction] = await Promise.all([
    getOrderById(id),
    getTransactionForOrder(id),
  ])

  if (!order) {
    return notFound()
  }
  if (user && order.user_id !== user.id) {
    return notFound()
  }

  const parsedAddress = shippingAddressSchema.safeParse(order.shipping_address)
  const shipping = parsedAddress.success ? parsedAddress.data : null

  return (
    <div className='mx-auto max-w-3xl px-4 py-8'>
      <div className='mb-6 flex items-center justify-between'>
        <h1 className='text-2xl font-bold text-ink'>Order Details</h1>
        <Link href='/shop' className='text-sm text-primary hover:underline'>
          Shop
        </Link>
      </div>

      {/* Order ID & Date */}
      <div className='mb-6 rounded-lg border border-border bg-surface-variant p-4'>
        <div className='flex flex-wrap gap-4 text-sm'>
          <div>
            <span className='text-ink-muted'>Order ID</span>
            <p className='font-mono text-ink'>{order.id.slice(0, 8)}...</p>
          </div>
          <div>
            <span className='text-ink-muted'>Date</span>
            <p className='text-ink'>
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
            <span className='text-ink-muted'>Payment</span>
            <p className='text-ink capitalize'>
              {order.payment_method || "N/A"}
            </p>
          </div>
          {/* Pull reference from the transaction ledger, preferring receipt_number */}
          {transaction &&
            (transaction.receipt_number || transaction.checkout_request_id) && (
              <div>
                <span className='text-ink-muted'>Reference</span>
                <p className='font-mono text-ink'>
                  {transaction.receipt_number ||
                    transaction.checkout_request_id}
                </p>
              </div>
            )}
        </div>
      </div>

      {/* Status Timeline */}
      <OrderStatusTimeline status={order.status || "pending"} />

      {/* Items */}
      <OrderItemsList items={order.items} />

      {/* Price Summary */}
      <div className='mt-6 rounded-lg border border-border bg-surface-variant p-4'>
        <h3 className='mb-3 font-medium text-ink'>Payment Summary</h3>
        <div className='space-y-1 text-sm'>
          <div className='flex justify-between text-ink'>
            <span>Subtotal</span>
            <span>{formatPrice(order.subtotal_amount)}</span>
          </div>
          {order.shipping_amount !== null && order.shipping_amount > 0 && (
            <div className='flex justify-between text-ink'>
              <span>Shipping</span>
              <span>{formatPrice(order.shipping_amount)}</span>
            </div>
          )}
          <div className='flex justify-between font-semibold text-ink border-t border-border pt-1 mt-1'>
            <span>Total</span>
            <span>{formatPrice(order.total_amount)}</span>
          </div>
          {order.deposit_amount !== null && order.deposit_amount > 0 && (
            <div className='flex justify-between text-primary'>
              <span>Deposit Paid</span>
              <span>{formatPrice(order.deposit_amount)}</span>
            </div>
          )}
          {order.balance_due !== null && order.balance_due > 0 && (
            <div className='flex justify-between text-warning'>
              <span>Balance Due</span>
              <span>{formatPrice(order.balance_due)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Shipping Address */}
      {shipping && (
        <div className='mt-6 rounded-lg border border-border bg-surface-variant p-4'>
          <h3 className='mb-2 font-medium text-ink'>Shipping Address</h3>
          <p className='text-sm text-ink-muted'>
            <span className='font-semibold text-ink'>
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
            <span className='text-xs text-ink-muted/80'>
              Nearest Landmark: {shipping.landmark}
            </span>
          </p>
        </div>
      )}
    </div>
  )
}
