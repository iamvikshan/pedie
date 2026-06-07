import React from 'react'
import type { OrderWithItemsAndMedia } from '@lib/data/orders'
import { resolveItemImages } from '@lib/utils/asset'
import Image from 'next/image'
import { CardShell } from '@components/ui/cardShell'
import { Button } from '@components/ui/button'
import { Badge } from '@components/ui/badge'
import { ListTile } from '@components/ui/listTile'
import { TbMapPin, TbPackage } from 'react-icons/tb'

interface DashboardRecentOrdersProps {
  orders: OrderWithItemsAndMedia[]
}

export function DashboardRecentOrders({ orders }: DashboardRecentOrdersProps) {
  return (
    <CardShell className='p-6 flex flex-col gap-4 h-full justify-between'>
      <div className='flex items-center justify-between mb-4'>
        <h3 className='text-lg font-bold text-ink'>Recent Orders</h3>
        <Button
          variant='ghost'
          size='sm'
          className='text-ink-muted hover:text-ink flex items-center gap-1'
          href='/account/orders'
        >
          View All &rarr;
        </Button>
      </div>

      <div
        className={
          orders.length === 1
            ? 'max-w-md'
            : 'grid grid-cols-1 sm:grid-cols-2 gap-4'
        }
      >
        {orders.length === 0 ? (
          <div className='flex flex-col gap-4 col-span-1 sm:col-span-2'>
            <ListTile
              title='No Orders Yet'
              subtitle='Start shopping to see your gear here.'
              leading={
                <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface-variant text-ink-muted'>
                  <TbPackage className='h-6 w-6' />
                </div>
              }
              className='p-3 border border-border/50 rounded-2xl font-sans'
            />
          </div>
        ) : (
          orders.slice(0, 2).map(order => {
            const firstItem = order.order_items?.[0]
            const resolvedImages = resolveItemImages(
              firstItem?.listing,
              firstItem?.listing?.product
            )
            const imagePath = resolvedImages[0] || null

            const leadingImage = imagePath ? (
              <div className='relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-surface-variant/50 p-1'>
                <Image
                  src={imagePath}
                  alt={firstItem?.product_name || 'Order product'}
                  fill
                  className='object-contain p-1'
                  sizes='48px'
                />
              </div>
            ) : (
              <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface-variant text-ink-muted'>
                <TbMapPin className='h-6 w-6' />
              </div>
            )

            return (
              <ListTile
                key={order.id}
                href={`/account/orders/${order.id}`}
                leading={leadingImage}
                title={`Order #${order.id.slice(0, 8)}`}
                subtitle={
                  <span className='font-mono text-xs'>
                    KES {order.total_kes.toLocaleString()}
                  </span>
                }
                trailing={
                  <div className='flex items-center gap-3'>
                    <span className='text-xs text-ink-muted hidden sm:inline'>
                      {order.created_at
                        ? new Date(order.created_at).toLocaleDateString('en-KE')
                        : 'N/A'}
                    </span>
                    <Badge variant='outline' className='capitalize'>
                      {order.status}
                    </Badge>
                  </div>
                }
                className='p-3 border border-border/50 rounded-2xl font-sans'
                alignItems='center'
                interactive
              />
            )
          })
        )}
      </div>
    </CardShell>
  )
}
