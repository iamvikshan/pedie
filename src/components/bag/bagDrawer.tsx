'use client'

import { useBagStore, useHasHydrated } from '@lib/bag/store'
import { BagItem } from '@components/bag/bagItem'
import { BagSummary } from '@components/bag/bagSummary'
import { Button } from '@components/ui/button'
import { TbShoppingBag, TbGhost2 } from 'react-icons/tb'
import { GlassDrawer } from '@components/ui/glassDrawer'

export function BagDrawer() {
  const { items, isOpen, closeBag } = useBagStore()
  const hydrated = useHasHydrated()

  if (!hydrated) return null

  return (
    <GlassDrawer
      isOpen={isOpen}
      onClose={closeBag}
      side='right'
      header={
        <h2 className='flex items-center gap-2 text-xl font-extrabold text-ink tracking-tight'>
          <TbShoppingBag className='h-6 w-6 text-primary' />
          Your Bag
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
            <BagSummary />
            <Button
              href='/account/checkout'
              onClick={closeBag}
              className='mt-3 w-full text-lg h-14'
            >
              Proceed to Checkout
            </Button>
            <Button
              variant='ghost'
              onClick={closeBag}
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
          <h3 className='mb-2 text-xl font-bold text-ink'>Your bag is empty</h3>
          <p className='mb-8 text-sm text-ink-muted max-w-[250px]'>
            Looks like you haven&apos;t added any stuff to your bag yet.
          </p>
          <Button
            href='/shop'
            onClick={closeBag}
            variant='secondary'
            className='w-full'
          >
            Start Shopping
          </Button>
        </div>
      ) : (
        <div className='flex flex-col gap-4'>
          {items.map(item => (
            <BagItem key={item.id} listing={item} />
          ))}
        </div>
      )}
    </GlassDrawer>
  )
}
