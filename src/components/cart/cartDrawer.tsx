'use client'

import { useCartStore, useHasHydrated } from '@lib/cart/store'
import { CartItem } from '@components/cart/cartItem'
import { CartSummary } from '@components/cart/cartSummary'
import { Button } from '@components/ui/button'
import { TbShoppingCart, TbGhost2 } from 'react-icons/tb'
import { GlassDrawer } from '@components/ui/glassDrawer'

export function CartDrawer() {
  const { items, isOpen, closeCart } = useCartStore()
  const hydrated = useHasHydrated()

  if (!hydrated) return null

  return (
    <GlassDrawer
      isOpen={isOpen}
      onClose={closeCart}
      side='right'
      header={
        <h2 className='flex items-center gap-2 text-xl font-extrabold text-ink tracking-tight'>
          <TbShoppingCart className='h-6 w-6 text-primary' />
          Your Cart
          {items.length > 0 && (
            <span className='flex h-6 min-w-[24px] items-center justify-center rounded-full bg-surface-variant text-xs font-bold text-ink-muted ml-1'>
              {items.length}
            </span>
          )}
        </h2>
      }
      footer={
        items.length > 0 ? (
          <div className='flex flex-col gap-3'>
            <CartSummary />
            <Button
              href='/checkout'
              onClick={closeCart}
              className='mt-3 w-full text-lg h-14'
            >
              Proceed to Checkout
            </Button>
            <Button
              variant='ghost'
              onClick={closeCart}
              className='w-full text-sm text-ink-muted hover:text-ink'
            >
              Continue Shopping
            </Button>
          </div>
        ) : undefined
      }
    >
      {/* Drawer Body - Items Array or Empty State */}
      {items.length === 0 ? (
        <div className='flex h-full flex-col items-center justify-center text-center'>
          <div className='mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-surface-variant text-ink-muted/50'>
            <TbGhost2 className='h-10 w-10' />
          </div>
          <h3 className='mb-2 text-xl font-bold text-ink'>
            Your cart is empty
          </h3>
          <p className='mb-8 text-sm text-ink-muted max-w-[250px]'>
            Looks like you haven&apos;t added any stuff to your cart yet.
          </p>
          <Button href='/shop' onClick={closeCart} className='w-full'>
            Start Shopping
          </Button>
        </div>
      ) : (
        <div className='flex flex-col gap-4'>
          {items.map(item => (
            <CartItem key={item.id} listing={item} />
          ))}
        </div>
      )}
    </GlassDrawer>
  )
}
