import { OrderItemsList } from '@components/orders/orderItems'
import { OrderStatusTimeline } from '@components/orders/statusTimeline'
import { formatKes } from '@/lib/pricing'
import { requireAuth } from '@lib/auth'
import { getOrderById, getTransactionForOrder } from '@data/orders'
import Link from 'next/link'
import { notFound } from 'next/navigation'

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requireAuth()
  const { id } = await params

  // V2.1: Parallel fetch Order and its associated Transaction
  const [order, transaction] = await Promise.all([
    getOrderById(id),
    getTransactionForOrder(id),
  ])

  if (!order) notFound()
  if (order.user_id !== user!.id) notFound()

  const shipping = order.shipping_address as {
    full_name?: string
    city?: string
    county?: string
  } | null

  return (
    <div className='space-y-6'>
      <div className='flex items-center justify-between'>
        <h1 className='text-2xl font-bold text-ink'>Order Details</h1>
        <Link
          href='/account/orders'
          className='text-sm text-primary hover:underline'
        >
          Back to Orders
        </Link>
      </div>

      {/* Order ID & Date */}
      <div className='rounded-lg border border-border bg-surface-variant p-4'>
        <div className='flex flex-wrap gap-4 text-sm'>
          <div>
            <span className='text-ink-muted'>Order ID</span>
            <p className='font-mono text-ink'>{order.id.slice(0, 8)}...</p>
          </div>
          <div>
            <span className='text-ink-muted'>Date</span>
            <p className='text-ink'>
              {order.created_at
                ? new Date(order.created_at).toLocaleDateString('en-KE', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : 'N/A'}
            </p>
          </div>
          <div>
            <span className='text-ink-muted'>Payment</span>
            <p className='text-ink capitalize'>
              {order.payment_method || 'N/A'}
            </p>
          </div>
          {/* V2.1: Pull reference from the transaction ledger, preferring receipt_number */}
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
      <OrderStatusTimeline status={order.status || 'pending'} />

      {/* Items */}
      <OrderItemsList items={order.items} />

      {/* Price Summary */}
      <div className='rounded-lg border border-border bg-surface-variant p-4'>
        <h3 className='mb-3 font-medium text-ink'>Payment Summary</h3>
        <div className='space-y-1 text-sm'>
          <div className='flex justify-between text-ink'>
            <span>Subtotal</span>
            <span>{formatKes(order.subtotal_kes)}</span>
          </div>
          {order.shipping_fee_kes !== null && order.shipping_fee_kes > 0 && (
            <div className='flex justify-between text-ink'>
              <span>Shipping</span>
              <span>{formatKes(order.shipping_fee_kes)}</span>
            </div>
          )}
          <div className='flex justify-between font-semibold text-ink border-t border-border pt-1 mt-1'>
            <span>Total</span>
            <span>{formatKes(order.total_kes)}</span>
          </div>
          {order.deposit_amount_kes !== null &&
            order.deposit_amount_kes > 0 && (
              <div className='flex justify-between text-primary'>
                <span>Deposit Paid</span>
                <span>{formatKes(order.deposit_amount_kes)}</span>
              </div>
            )}
          {order.balance_due_kes !== null && order.balance_due_kes > 0 && (
            <div className='flex justify-between text-yellow-400'>
              <span>Balance Due</span>
              <span>{formatKes(order.balance_due_kes)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Shipping Address */}
      {shipping && (shipping.full_name || shipping.city) && (
        <div className='rounded-lg border border-border bg-surface-variant p-4'>
          <h3 className='mb-2 font-medium text-ink'>Shipping Address</h3>
          <p className='text-sm text-ink-muted'>
            {shipping.full_name && (
              <>
                {shipping.full_name}
                <br />
              </>
            )}
            {shipping.city}
            {shipping.county ? `, ${shipping.county}` : ''}
          </p>
        </div>
      )}
    </div>
  )
}
