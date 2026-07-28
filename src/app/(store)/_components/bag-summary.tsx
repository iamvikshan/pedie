"use client"

import { formatPrice } from "@/lib/format"
import type { publicVwBagTotalsRowSchema } from "@schemas/supazod"
import type { z } from "@schemas/supazod"

export type BagSummaryProps = {
  totals: z.infer<typeof publicVwBagTotalsRowSchema>
  isPending?: boolean
}

export function BagSummary({ totals, isPending = false }: BagSummaryProps) {
  const subtotal = totals.subtotal ?? 0
  const dueNow = totals.amount_due_now ?? 0
  const balanceDue = totals.balance_due ?? 0
  const shippingCost = totals.shipping_cost ?? 0

  // A preorder bag owes a balance later; a standard bag is paid in full now.
  const isPreorderBag = balanceDue > 0

  return (
    <div
      className={`flex flex-col gap-3 text-sm transition-all duration-200 ${
        isPending ? "opacity-50 pointer-events-none" : ""
      }`}
    >
      <div className='flex justify-between font-medium text-muted-foreground'>
        <span>Subtotal</span>
        <span className='text-foreground font-mono'>
          {formatPrice(subtotal)}
        </span>
      </div>

      <div className='flex justify-between font-medium text-muted-foreground'>
        <span>Shipping</span>
        <span className='rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary'>
          {shippingCost === 0 ? "FREE" : formatPrice(shippingCost)}
        </span>
      </div>

      {isPreorderBag && (
        <div className='my-2 flex flex-col gap-2 rounded-xl border border-warning/20 bg-warning/5 p-3'>
          <div className='flex justify-between font-bold text-warning-dark'>
            <span>Deposit Due Now</span>
            <span className='font-mono'>{formatPrice(dueNow)}</span>
          </div>
          <div className='flex justify-between text-xs font-medium text-warning-dark/70'>
            <span>Balance on Delivery</span>
            <span className='font-mono'>{formatPrice(balanceDue)}</span>
          </div>
        </div>
      )}

      <div className='mt-2 flex items-end justify-between border-t border-border/50 pt-4'>
        <span className='text-base font-bold text-foreground'>
          {isPreorderBag ? "Amount Due" : "Total"}
        </span>
        <span className='text-2xl font-extrabold tracking-tight text-foreground font-mono'>
          {isPreorderBag ? formatPrice(dueNow) : formatPrice(subtotal)}
        </span>
      </div>
    </div>
  )
}
