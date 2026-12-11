"use client"

import type { ReactNode } from "react"
import { MPESA_ENABLED, PAYPAL_ENABLED } from "@/config"
import { BrandPlate, MpesaMark, PaypalMark } from "@components/ui/brand-logos"
import { MpesaPayment } from "./mpesa-payment"
import { PaypalPayment } from "./paypal-payment"

export type PaymentMethodsProps = {
  orderId: string
  amount: number
  phone: string | null
  onTerminal?: ((message: string) => void) | undefined
  onAttemptRefundRequired?: (() => void) | undefined
  onMpesaSuccess: (receiptNumber: string) => void
}

/** Polite killswitch notice: a disabled method is shown, not hidden. */
function MethodUnavailable({
  label,
  mark,
}: {
  label: string
  mark: ReactNode
}) {
  return (
    <div className='flex items-center gap-3 rounded-2xl border border-dashed border-border/70 bg-muted/30 p-4'>
      <BrandPlate label={label} className='opacity-60 grayscale'>
        {mark}
      </BrandPlate>
      <div>
        <p className='font-heading text-sm font-bold text-foreground'>
          {label} is temporarily unavailable
        </p>
        <p className='text-xs text-muted-foreground'>
          We've paused it briefly — please use another option below.
        </p>
      </div>
    </div>
  )
}

/**
 * The fresh-checkout payment section. Both methods are always shown: an enabled
 * method renders its interactive form/button; a disabled one (its
 * NEXT_PUBLIC_*_ENABLED build flag off) renders a polite temporarily-unavailable
 * notice rather than vanishing, so the killswitch is visible to the shopper.
 * The payment API routes independently reject a disabled method.
 */
export function PaymentMethods({
  orderId,
  amount,
  phone,
  onTerminal,
  onAttemptRefundRequired,
  onMpesaSuccess,
}: PaymentMethodsProps) {
  if (!MPESA_ENABLED && !PAYPAL_ENABLED) {
    return (
      <div className='space-y-1 rounded-2xl border border-border/60 bg-muted/30 p-5 text-center'>
        <p className='font-heading text-sm font-bold text-foreground'>
          Payments are temporarily unavailable
        </p>
        <p className='text-sm text-muted-foreground'>
          We've briefly paused online payments. Please check back shortly or
          reach us at support@pedie.tech.
        </p>
      </div>
    )
  }

  return (
    <div className='space-y-5'>
      {PAYPAL_ENABLED ? (
        <PaypalPayment order_id={orderId} />
      ) : (
        <MethodUnavailable label='PayPal' mark={<PaypalMark height={20} />} />
      )}

      <div className='flex items-center gap-3'>
        <span className='h-px flex-1 bg-border' aria-hidden='true' />
        <span className='text-xs font-semibold uppercase tracking-widest text-muted-foreground'>
          or
        </span>
        <span className='h-px flex-1 bg-border' aria-hidden='true' />
      </div>

      {MPESA_ENABLED ? (
        <div className='space-y-4 rounded-2xl border border-border/60 bg-muted/20 p-4'>
          <div className='flex items-center gap-3'>
            <BrandPlate label='M-Pesa'>
              <MpesaMark height={20} />
            </BrandPlate>
            <div>
              <p className='font-heading text-sm font-bold text-foreground'>
                Pay with M-Pesa
              </p>
              <p className='text-xs text-muted-foreground'>
                Instant STK push to your phone
              </p>
            </div>
          </div>
          <MpesaPayment
            amount={amount}
            order_id={orderId}
            phone={phone}
            onSuccess={onMpesaSuccess}
            onTerminal={onTerminal}
            onAttemptRefundRequired={onAttemptRefundRequired}
          />
        </div>
      ) : (
        <MethodUnavailable label='M-Pesa' mark={<MpesaMark height={20} />} />
      )}
    </div>
  )
}
