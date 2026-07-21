import type { z } from "zod"
import type {
  publicOrdersRowSchema,
  publicVwStorefrontBagItemsRowSchema,
} from "@schemas/supazod"
import type { ActiveOrderTotals } from "@/lib/data/orders"
import { formatPrice } from "@/lib/format"
import Image from "next/image"
import { TbPhoto, TbTruck } from "react-icons/tb"
import { CouponInput } from "./coupon-input"
import { ConditionBadge } from "@/app/(store)/_components/condition-badge"

type OrderSummaryProps = {
  order: z.infer<typeof publicOrdersRowSchema>
  items: z.infer<typeof publicVwStorefrontBagItemsRowSchema>[]
  totals: ActiveOrderTotals
}

export function OrderSummary({ order, items, totals }: OrderSummaryProps) {
  const subtotal = totals.subtotal ?? 0
  const discount = totals.discount_total ?? 0
  const shipping = totals.shipping_cost ?? 0
  const dueNow = totals.amount_due_now ?? 0
  const balance = totals.balance_due ?? 0
  const total = subtotal - discount + shipping

  return (
    <div className='rounded-3xl border border-border/50 bg-surface/80 p-6 shadow-sm backdrop-blur-md space-y-6'>
      <div>
        <h2 className='text-lg font-extrabold text-ink tracking-tight mb-1'>
          Order Summary
        </h2>
        <p className='text-xs text-ink-muted'>
          Review your line items, pricing, and applied promo codes.
        </p>
      </div>

      {/* Items Scroll Area */}
      <div className='max-h-[320px] overflow-y-auto pr-1 space-y-3.5 scrollbar-thin scrollbar-thumb-border/30 scrollbar-track-transparent'>
        {items.map(item => {
          const productName = item.product_variant_name ?? "Refurbished Device"
          const imageUrl = item.offer_images?.[0]
          const qty = item.quantity ?? 1
          const unitPrice = item.price ?? 0
          const lineTotal = qty * unitPrice

          return (
            <div
              key={item.order_item_id}
              className='flex items-center gap-3.5 pb-3.5 border-b border-border/20 last:pb-0 last:border-0 group'
            >
              {/* Image Squircle */}
              <div className='relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-variant/40 p-1.5 border border-border/20'>
                {imageUrl ? (
                  <Image
                    src={imageUrl}
                    alt={`Refurbished ${productName}`}
                    fill
                    className='object-contain p-0.5 mix-blend-multiply dark:mix-blend-normal transition-transform duration-300 group-hover:scale-105'
                    sizes='56px'
                  />
                ) : (
                  <div className='flex h-full w-full items-center justify-center text-ink-muted/40'>
                    <TbPhoto className='h-5 w-5' aria-hidden='true' />
                  </div>
                )}
              </div>

              {/* Item Details */}
              <div className='flex-1 min-w-0'>
                <h4 className='text-xs font-bold text-ink line-clamp-1 group-hover:text-primary transition-colors'>
                  {productName}
                </h4>

                <div className='flex flex-wrap items-center gap-1 mt-1'>
                  {item.condition && (
                    <ConditionBadge
                      condition={item.condition}
                      variant='circle'
                    />
                  )}

                  {(item.storage ?? item.color) && (
                    <span className='inline-flex h-4 items-center rounded-full bg-surface-variant/70 px-2 text-[9px] font-medium text-ink-muted border border-border/20'>
                      {[item.storage, item.color].filter(Boolean).join(" • ")}
                    </span>
                  )}
                </div>

                <p className='text-[10px] font-semibold text-ink-muted mt-1 tracking-tight'>
                  {qty} × {formatPrice(unitPrice)}
                </p>
              </div>

              {/* Line Price */}
              <div className='text-right shrink-0'>
                <span className='text-xs font-bold text-ink font-mono'>
                  {formatPrice(lineTotal)}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Coupon Application Airlock */}
      <div className='border-t border-b border-border/30 py-4.5'>
        <CouponInput orderId={order.id} activeCoupon={order.discount_code} />
      </div>

      {/* Financial Math Ledger */}
      <div className='space-y-3 text-sm'>
        <div className='flex justify-between text-ink-muted text-xs'>
          <span>Subtotal</span>
          <span className='font-semibold text-ink font-mono'>
            {formatPrice(subtotal)}
          </span>
        </div>

        {discount > 0 && (
          <div className='flex justify-between text-primary text-xs animate-fadeIn'>
            <span className='flex items-center gap-1'>
              Discount {order.discount_code && `(${order.discount_code})`}
            </span>
            <span className='font-bold font-mono'>
              -{formatPrice(discount)}
            </span>
          </div>
        )}

        <div className='flex justify-between text-ink-muted text-xs'>
          <span className='flex items-center gap-1'>
            <TbTruck className='h-4 w-4 text-ink-muted/70' /> Shipping
          </span>
          <span className='font-semibold text-primary font-mono'>
            {shipping === 0 ? "Free" : formatPrice(shipping)}
          </span>
        </div>

        <div className='flex justify-between text-ink font-extrabold border-t border-border/30 pt-3 text-base'>
          <span>Total</span>
          <span className='font-mono'>{formatPrice(total)}</span>
        </div>

        {/* Preorder deposit breakdown — only when a balance is owed later */}
        {balance > 0 && (
          <div className='rounded-2xl bg-primary/5 border border-primary/10 p-3.5 space-y-2 animate-fadeIn'>
            <div className='flex justify-between text-primary font-bold text-xs'>
              <span>Deposit Due Now</span>
              <span className='font-mono'>{formatPrice(dueNow)}</span>
            </div>
            <div className='flex justify-between text-ink-muted/80 text-[10px] font-semibold border-t border-primary/10 pt-2 tracking-tight'>
              <span>Balance to Pay on Delivery</span>
              <span className='font-mono'>{formatPrice(balance)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
