import type { OrderItem } from '@app-types/order'
import { formatKes } from '@/lib/pricing'

interface OrderItemsListProps {
  items: OrderItem[]
}

export function OrderItemsList({ items }: OrderItemsListProps) {
  if (items.length === 0) {
    return (
      <div className='rounded-lg border border-border bg-surface-variant p-4'>
        <p className='text-sm text-ink-muted'>No items in this order.</p>
      </div>
    )
  }

  return (
    <div className='rounded-lg border border-border bg-surface-variant p-4'>
      <h3 className='mb-3 font-medium text-ink'>Items ({items.length})</h3>
      <div className='divide-y divide-border'>
        {items.map(item => (
          <div
            key={item.id}
            className='flex items-center justify-between py-3 first:pt-0 last:pb-0'
          >
            <div>
              <p className='text-sm text-ink'>{item.product_name}</p>
              <p className='text-xs font-mono text-ink-muted'>
                {item.listing_sku?.slice(0, 12)}...
              </p>
            </div>
            <div className='text-right'>
              <p className='text-sm font-medium text-ink'>
                {formatKes(item.unit_price_kes)}
              </p>
              {/* Restored the UI block since it's back in the DB! */}
              {item.deposit_kes !== null && item.deposit_kes > 0 && (
                <p className='text-xs text-primary'>
                  Deposit: {formatKes(item.deposit_kes)}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
