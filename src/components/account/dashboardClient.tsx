'use client'

import React from 'react'
import { TbShoppingCart } from 'react-icons/tb'
import { Button } from '@/components/ui/button'
import { useCartStore, useHasHydrated } from '@lib/cart/store'
import { DashboardActionCard } from '@/components/account/dashboardActionCard'

/**
 * Client-side card component that displays the user's shopping cart status.
 */
export function DashboardCartCard() {
  const hasHydrated = useHasHydrated()
  const itemCount = useCartStore(s => s.items.length)
  const displayCount = hasHydrated ? itemCount : 0

  return (
    <DashboardActionCard
      icon={<TbShoppingCart className='h-5 w-5' />}
      iconContainerClass='bg-primary/10 text-primary'
      title='Shopping Bag'
      action={
        displayCount > 0 ? (
          <Button variant='primary' href='/account/cart' className='w-full'>
            Checkout Now
          </Button>
        ) : (
          <Button variant='secondary' href='/shop' className='w-full'>
            Shop
          </Button>
        )
      }
    >
      <p className='text-sm text-ink-muted'>
        {displayCount === 1
          ? '1 item in your bag'
          : `${displayCount} items in your bag`}
      </p>
    </DashboardActionCard>
  )
}
