'use client'

import { formatKes } from '@/lib/pricing'
import { useCartStore } from '@lib/cart/store'

export function CartSummary() {
  const items = useCartStore(s => s.items)
  const total = useCartStore(s => s.getTotal())
  const depositTotal = useCartStore(s => s.getDepositTotal())
  const hasPreorderItems = items.some(item => item.listing_type === 'preorder')

  return (
    <div className='flex flex-col gap-3 text-sm'>
      <div className='flex justify-between font-medium text-ink-muted'>
        <span>Subtotal</span>
        <span className='text-ink font-mono'>{formatKes(total)}</span>
      </div>

      <div className='flex justify-between font-medium text-ink-muted'>
        <span>Shipping</span>
        <span className='rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary'>
          FREE
        </span>
      </div>

      {hasPreorderItems && (
        <div className='my-2 flex flex-col gap-2 rounded-xl border border-warning/20 bg-warning/5 p-3'>
          <div className='flex justify-between font-bold text-warning-dark'>
            <span>Deposit Due Now</span>
            <span className='font-mono'>{formatKes(depositTotal)}</span>
          </div>
          <div className='flex justify-between text-xs font-medium text-warning-dark/70'>
            <span>Balance on Delivery</span>
            <span className='font-mono'>
              {formatKes(Math.max(0, total - depositTotal))}
            </span>
          </div>
        </div>
      )}

      <div className='mt-2 flex items-end justify-between border-t border-border/50 pt-4'>
        <span className='text-base font-bold text-ink'>
          {hasPreorderItems ? 'Amount Due' : 'Total'}
        </span>
        <span className='text-2xl font-extrabold tracking-tight text-ink font-mono'>
          {hasPreorderItems ? formatKes(depositTotal) : formatKes(total)}
        </span>
      </div>
    </div>
  )
}
