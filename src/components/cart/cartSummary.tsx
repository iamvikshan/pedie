'use client'

import { formatKes } from '@lib/pricing'
import { useCartStore } from '@lib/cart/store'
import Link from 'next/link'

export function CartSummary() {
  const items = useCartStore(s => s.items)
  const total = useCartStore(s => s.getTotal())
  const depositTotal = useCartStore(s => s.getDepositTotal())
  const hasPreorderItems = items.some(item => item.listing_type === 'preorder')

  return (
    <div className='rounded-xl border border-border bg-surface-variant p-6'>
      <h2 className='mb-4 text-lg font-bold text-ink'>Order Summary</h2>

      <div className='space-y-3 text-sm'>
        <div className='flex justify-between text-ink'>
          <span>Subtotal</span>
          <span>{formatKes(total)}</span>
        </div>

        <div className='flex justify-between text-ink'>
          <span>Shipping</span>
          <span className='text-primary'>Free</span>
        </div>

        {hasPreorderItems && (
          <>
            <div className='border-t border-border pt-3'>
              <div className='flex justify-between text-warning'>
                <span>Deposit Due Now</span>
                <span>{formatKes(depositTotal)}</span>
              </div>
              <div className='mt-1 flex justify-between text-ink-muted'>
                <span>Balance on Delivery</span>
                <span>{formatKes(Math.max(0, total - depositTotal))}</span>
              </div>
            </div>
          </>
        )}

        <div className='border-t border-border pt-3'>
          <div className='flex justify-between text-base font-bold text-ink'>
            <span>Total</span>
            <span>{formatKes(total)}</span>
          </div>
        </div>
      </div>

      <div className='mt-6 space-y-3'>
        <Link
          href='/checkout'
          className='flex w-full items-center justify-center rounded-md bg-primary px-4 py-3 text-sm font-medium text-white hover:bg-primary-dark transition-colors'
        >
          Proceed to Checkout
        </Link>

        <Link
          href='/'
          className='flex w-full items-center justify-center rounded-md border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-surface-variant/80 transition-colors'
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  )
}
