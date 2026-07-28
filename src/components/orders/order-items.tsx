import { formatPrice } from "@/lib/format"
import type { OrderDetailItem } from "@/lib/data/orders"

type OrderItemsListProps = {
  items: OrderDetailItem[]
}

export function OrderItemsList({ items }: OrderItemsListProps) {
  if (items.length === 0) {
    return (
      <div className='rounded-lg border border-border bg-muted p-4'>
        <p className='text-sm text-muted-foreground'>No items in this order.</p>
      </div>
    )
  }

  return (
    <div className='rounded-lg border border-border bg-muted p-4'>
      <h3 className='mb-3 font-medium text-foreground'>
        Items ({items.length})
      </h3>
      <div className='divide-y divide-border'>
        {items.map(item => (
          <div
            key={item.id}
            className='flex items-center justify-between py-3 first:pt-0 last:pb-0'
          >
            <div>
              <p className='text-sm text-foreground'>{item.product_name}</p>
              <p className='text-xs font-mono text-muted-foreground'>
                {item.listing_sku.slice(0, 12)}...
              </p>
            </div>
            <div className='text-right'>
              <p className='text-sm font-medium text-foreground'>
                {formatPrice(item.unit_price)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
