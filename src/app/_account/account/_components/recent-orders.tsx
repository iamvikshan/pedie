import React from "react"
import Link from "next/link"
import { CardShell } from "@components/ui/card-shell"
import { formatPrice } from "@/lib/format"
import { buttonVariants } from "@components/ui/button-variants"
import { Badge } from "@/components/ui/badge"
import { ListTile } from "@components/ui/list-tile"
import { IconPackage } from "@tabler/icons-react"
import { publicOrdersRowSchema } from "@/schemas/supazod"
import type { z } from "@schemas/supazod"
import { cn } from "@utils/cn"

export type RecentOrder = z.infer<typeof publicOrdersRowSchema>

type DashboardRecentOrdersProps = {
  orders: RecentOrder[]
}

export function DashboardRecentOrders({ orders }: DashboardRecentOrdersProps) {
  return (
    <CardShell className='p-6 flex flex-col gap-4 h-full justify-between'>
      <div className='flex items-center justify-between mb-4'>
        <h3 className='text-lg font-bold text-foreground'>Recent Orders</h3>
        <Link
          href='/account/orders'
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "text-muted-foreground hover:text-foreground flex items-center gap-1",
          )}
        >
          View All &rarr;
        </Link>
      </div>

      <div
        className={
          orders.length === 1
            ? "max-w-md"
            : "grid grid-cols-1 sm:grid-cols-2 gap-4"
        }
      >
        {orders.length === 0 ? (
          <div className='flex flex-col gap-4 col-span-1 sm:col-span-2'>
            <ListTile
              title='No Orders Yet'
              subtitle='Start shopping to see your gear here.'
              leading={
                <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground'>
                  <IconPackage className='h-6 w-6' />
                </div>
              }
              className='p-3 border border-border/50 rounded-2xl font-sans'
            />
          </div>
        ) : (
          orders.slice(0, 2).map(order => {
            const leadingImage = (
              <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground'>
                <IconPackage className='h-6 w-6' />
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
                    {formatPrice(order.total_amount)}
                  </span>
                }
                trailing={
                  <div className='flex items-center gap-3'>
                    <span className='text-xs text-muted-foreground hidden sm:inline'>
                      {order.created_at
                        ? new Date(order.created_at).toLocaleDateString("en-KE")
                        : "N/A"}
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
