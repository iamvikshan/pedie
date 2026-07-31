import Link from "next/link"
import { formatPrice } from "@/lib/format"
import { requireAuth } from "@lib/auth"
import { getOrdersByUser } from "@/lib/data/orders"
import { buttonVariants } from "@components/ui/button-variants"
import { cn } from "@utils/cn"

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-warning/15 text-warning border-warning/30",
  confirmed: "bg-info/15 text-info border-info/30",
  processing: "bg-primary/15 text-primary border-primary/30",
  shipped: "bg-info/15 text-info border-info/30",
  delivered: "bg-success/15 text-success border-success/30",
  cancelled: "bg-destructive/15 text-destructive border-destructive/30",
}

export default async function OrdersListPage() {
  const user = await requireAuth()
  const orders = await getOrdersByUser(user.id)

  return (
    <div className='flex flex-col gap-6'>
      <h1 className='text-2xl font-bold text-foreground'>My Orders</h1>

      {orders.length === 0 ? (
        <div className='rounded-lg border border-border bg-card p-8 text-center'>
          <p className='text-muted-foreground'>No orders yet.</p>
          <Link
            href='/shop'
            className={cn(
              buttonVariants({ variant: "secondary" }),
              "mt-4 inline-flex",
            )}
          >
            Start shopping
          </Link>
        </div>
      ) : (
        <div className='flex flex-col gap-3'>
          {orders.map(order => (
            <Link
              key={order.id}
              href={`/account/orders/${order.id}`}
              className='block rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/50'
            >
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-3'>
                  <span className='font-mono text-sm text-foreground'>
                    {order.id.slice(0, 8)}...
                  </span>
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize",
                      STATUS_COLORS[order.status] ??
                        "bg-muted text-muted-foreground border-border",
                    )}
                  >
                    {order.status}
                  </span>
                </div>
                <div className='flex items-center gap-4 text-sm'>
                  <span className='text-muted-foreground capitalize'>
                    {order.payment_method}
                  </span>
                  <span className='font-medium text-foreground'>
                    {formatPrice(order.total_amount)}
                  </span>
                </div>
              </div>
              <p className='mt-1 text-xs text-muted-foreground'>
                {order.created_at
                  ? new Date(order.created_at).toLocaleDateString("en-KE", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })
                  : "N/A"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
