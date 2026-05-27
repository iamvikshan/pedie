import { formatKes } from '@/lib/pricing'
import { requireAuth } from '@lib/auth'
import { getOrdersByUser } from '@data/orders'
import Link from 'next/link'

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-warning-bg text-warning',
  confirmed: 'bg-info-bg text-info',
  processing: 'bg-badge-premium/10 text-badge-premium',
  shipped: 'bg-info-bg text-info',
  delivered: 'bg-success-bg text-success',
  cancelled: 'bg-error-bg text-error',
}

export default async function OrdersListPage() {
  const user = await requireAuth()
  const orders = await getOrdersByUser(user!.id)

  return (
    <div className='space-y-6'>
      <h1 className='text-2xl font-bold text-ink'>My Orders</h1>

      {orders.length === 0 ? (
        <div className='rounded-lg border border-border bg-surface-variant p-8 text-center'>
          <p className='text-ink-muted'>No orders yet.</p>
          <Link
            href='/collections'
            className='mt-4 inline-block text-sm text-primary hover:underline'
          >
            Start shopping
          </Link>
        </div>
      ) : (
        <div className='space-y-3'>
          {orders.map(order => (
            <Link
              key={order.id}
              href={`/account/orders/${order.id}`}
              className='block rounded-lg border border-border bg-surface-variant p-4 transition-colors hover:bg-surface-variant/80'
            >
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-3'>
                  <span className='font-mono text-sm text-ink'>
                    {order.id.slice(0, 8)}...
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      STATUS_COLORS[order.status || 'pending'] ||
                      'bg-ink-muted/10 text-ink-muted'
                    }`}
                  >
                    {order.status || 'pending'}
                  </span>
                </div>
                <div className='flex items-center gap-4 text-sm'>
                  <span className='text-ink-muted capitalize'>
                    {order.payment_method}
                  </span>
                  <span className='font-medium text-ink'>
                    {formatKes(order.total_kes)}
                  </span>
                </div>
              </div>
              <p className='mt-1 text-xs text-ink-muted'>
                {order.created_at
                  ? new Date(order.created_at).toLocaleDateString('en-KE', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'N/A'}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
