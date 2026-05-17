'use client'

import { AnimatePresence, motion } from 'motion/react'
import { TbX, TbShoppingCart, TbGhost2 } from 'react-icons/tb'
import { useCartStore, useHasHydrated } from '@lib/cart/store'
import { CartItem } from '@components/cart/cartItem'
import { CartSummary } from '@components/cart/cartSummary'
import { Button } from '@components/ui/button'
import { DEFAULT_COLLECTION_HREF } from '@/config'
import { useEffect } from 'react'

export function CartDrawer() {
  const { items, isOpen, closeCart } = useCartStore()
  const hydrated = useHasHydrated()

  useEffect(() => {
    if (!isOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeCart()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, closeCart])

  if (!hydrated) return null

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className='fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm'
            onClick={closeCart}
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className='fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-md flex-col bg-surface shadow-2xl border-l border-border/50'
          >
            <div className='flex items-center justify-between border-b border-border/50 px-6 py-4'>
              <h2 className='flex items-center gap-2 text-xl font-extrabold text-ink tracking-tight'>
                <TbShoppingCart className='h-6 w-6 text-primary' />
                Your Cart
                {items.length > 0 && (
                  <span className='flex h-6 min-w-[24px] items-center justify-center rounded-full bg-surface-variant text-xs font-bold text-ink-muted ml-1'>
                    {items.length}
                  </span>
                )}
              </h2>
              <button
                onClick={closeCart}
                className='rounded-full p-2 text-ink-muted transition-colors hover:bg-surface-variant hover:text-ink active:scale-95'
                aria-label='Close cart'
              >
                <TbX className='h-5 w-5' />
              </button>
            </div>

            <div className='flex-1 overflow-y-auto px-6 py-6 custom-scrollbar'>
              {items.length === 0 ? (
                <div className='flex h-full flex-col items-center justify-center text-center'>
                  <div className='mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-surface-variant text-ink-muted/50'>
                    <TbGhost2 className='h-10 w-10' />
                  </div>
                  <h3 className='mb-2 text-xl font-bold text-ink'>
                    Your cart is empty
                  </h3>
                  <p className='mb-8 text-sm text-ink-muted max-w-[250px]'>
                    Looks like you haven&apos;t added any stuff to your cart
                    yet.
                  </p>
                  <Button
                    href={DEFAULT_COLLECTION_HREF}
                    onClick={closeCart}
                    className='w-full'
                  >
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
            </div>

            {items.length > 0 && (
              <div className='border-t border-border/50 bg-surface-variant/30 p-6 backdrop-blur-md'>
                <CartSummary />

                <div className='mt-6 flex flex-col gap-3'>
                  <Button
                    href='/checkout'
                    onClick={closeCart}
                    className='w-full text-lg h-14'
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
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
