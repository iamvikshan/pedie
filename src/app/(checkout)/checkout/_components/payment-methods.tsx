"use client"

import { MPESA_ENABLED, PAYPAL_ENABLED } from "@/config"
import { BrandPlate, MpesaMark } from "@components/ui/brand-logos"
import { MpesaPayment } from "./mpesa-payment"
import { PaypalPayment } from "./paypal-payment"

export type PaymentMethodsProps = {
  orderId: string
  amount: number
  phone: string | null
  onMpesaSuccess: (receiptNumber: string) => void
  onPaypalSuccess: (paypalOrderId: string) => void
  onError: (error: string) => void
}

/**
 * The fresh-checkout payment section, shown with no method picker to click:
 * the PayPal button and the M-Pesa form are both visible at once (PayPal
 * first, then M-Pesa pre-expanded with its phone field inline). Each method
 * respects its NEXT_PUBLIC_*_ENABLED build flag, and the "or" divider only
 * appears when both are live. This is the single source of truth for the
 * payment UI — the recovery banner reuses the same MpesaPayment/PaypalPayment
 * primitives for method-specific retries.
 */
export function PaymentMethods({
  orderId,
  amount,
  phone,
  onMpesaSuccess,
  onPaypalSuccess,
  onError,
}: PaymentMethodsProps) {
  if (!MPESA_ENABLED && !PAYPAL_ENABLED) {
    return (
      <p className='rounded-2xl border border-border/50 bg-surface-variant/50 p-4 text-center text-sm text-ink-muted'>
        No payment methods are available right now. Please check back shortly.
      </p>
    )
  }

  const bothEnabled = MPESA_ENABLED && PAYPAL_ENABLED

  return (
    <div className='space-y-5'>
      {PAYPAL_ENABLED && (
        <PaypalPayment
          order_id={orderId}
          onSuccess={onPaypalSuccess}
          onError={onError}
        />
      )}

      {bothEnabled && (
        <div className='flex items-center gap-3'>
          <span className='h-px flex-1 bg-border' aria-hidden='true' />
          <span className='text-xs font-semibold uppercase tracking-widest text-ink-muted'>
            or
          </span>
          <span className='h-px flex-1 bg-border' aria-hidden='true' />
        </div>
      )}

      {MPESA_ENABLED && (
        <div className='space-y-4 rounded-2xl border border-border/60 bg-surface-variant/20 p-4'>
          <div className='flex items-center gap-3'>
            <BrandPlate label='M-Pesa'>
              <MpesaMark height={20} />
            </BrandPlate>
            <div>
              <p className='font-heading text-sm font-bold text-ink'>
                Pay with M-Pesa
              </p>
              <p className='text-xs text-ink-muted'>
                Instant STK push to your phone
              </p>
            </div>
          </div>
          <MpesaPayment
            amount={amount}
            order_id={orderId}
            phone={phone}
            onSuccess={onMpesaSuccess}
            onError={onError}
          />
        </div>
      )}
    </div>
  )
}
