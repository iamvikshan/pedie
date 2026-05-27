import { OrderItemsList } from '@components/orders/orderItems'
import { OrderStatusTimeline } from '@components/orders/statusTimeline'
import { formatKes } from '@/lib/pricing'
import { requireAuth } from '@lib/auth'
import { getOrderById, getTransactionForOrder } from '@data/orders'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ShippingAddress } from '@app-types/order'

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

  const createdAt = (() => {
    if (!order.created_at) return null

    const date = new Date(order.created_at)

    return Number.isNaN(date.getTime()) ? null : date
  })()

  const shipping = order.shipping_address as Partial<ShippingAddress> | null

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
        <div className='grid gap-4 sm:grid-cols-2 text-sm'>
          <div>
            <span className='text-ink-muted'>Order ID: </span>
            <span className='font-mono font-semibold text-ink'>{order.id}</span>
          </div>
          <div className='sm:text-right'>
            <span className='text-ink-muted'>Date: </span>
            <span className='font-semibold text-ink'>
              {createdAt
                ? createdAt.toLocaleDateString('en-KE', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Timeline Status */}
      <div className='rounded-lg border border-border bg-surface-variant p-4'>
        <h3 className='mb-4 font-medium text-ink'>Order Progress</h3>
        <OrderStatusTimeline status={order.status} />
      </div>

      {/* Main Order Split */}
      <div className='grid gap-6 md:grid-cols-3'>
        {/* Left: Items (2/3 width) */}
        <div className='md:col-span-2 space-y-4'>
          <div className='rounded-lg border border-border bg-surface-variant p-4'>
            <h3 className='mb-4 font-medium text-ink'>Items</h3>
            <OrderItemsList items={order.items || []} />
          </div>
        </div>

        {/* Right: Payment Ledger Summary (1/3 width) */}
        <div className='rounded-lg border border-border bg-surface-variant p-4 space-y-3 h-fit'>
          <h3 className='font-medium text-ink border-b border-border pb-2'>
            Payment Ledger
          </h3>
          <div className='flex justify-between text-sm text-ink-muted'>
            <span>Payment Method</span>
            <span className='font-semibold uppercase text-ink'>
              {order.payment_method}
            </span>
          </div>
          {transaction && (
            <div className='flex justify-between text-sm text-ink-muted'>
              <span>Reference Code</span>
              <span className='font-mono font-semibold text-ink'>
                {transaction.receipt_number || 'Pending'}
              </span>
            </div>
          )}
          <div className='flex justify-between text-sm text-ink-muted pt-2 border-t border-border/50'>
            <span>Subtotal</span>
            <span>{formatKes(order.subtotal_kes)}</span>
          </div>
          {order.shipping_fee_kes !== null && order.shipping_fee_kes > 0 && (
            <div className='flex justify-between text-sm text-ink-muted'>
              <span>Shipping Fee</span>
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
            <div className='flex justify-between text-warning'>
              <span>Balance Due</span>
              <span>{formatKes(order.balance_due_kes)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Shipping Address */}
      {shipping && (shipping.full_name || shipping.city || shipping.county) && (
        <div className='rounded-lg border border-border bg-surface-variant p-4'>
          <h3 className='mb-2 font-medium text-ink'>Shipping Address</h3>
          <p className='text-sm text-ink-muted'>
            {shipping.full_name && (
              <>
                {shipping.full_name}
                <br />
              </>
            )}
            {shipping.city && <span>{shipping.city}</span>}
            {shipping.county && (
              <span>
                {shipping.city ? `, ${shipping.county}` : shipping.county}
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  )
}
