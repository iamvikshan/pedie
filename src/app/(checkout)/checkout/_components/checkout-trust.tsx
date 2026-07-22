import {
  TbBrandPaypal,
  TbLock,
  TbRefresh,
  TbShieldCheck,
  TbTruck,
} from "react-icons/tb"

/**
 * Checkout reassurance strip (Stripe/Link register): encryption promise,
 * accepted payment brands, and the standing guarantees. Static trust copy —
 * no per-order amounts here, so nothing to DB-drive.
 */
export function CheckoutTrust() {
  return (
    <div className='rounded-3xl border border-border/50 bg-surface/60 p-5 space-y-4'>
      <div className='flex items-center gap-2 text-sm font-semibold text-ink'>
        <TbLock className='h-4 w-4 text-primary' aria-hidden='true' />
        Secure checkout — your payment is encrypted
      </div>

      <div className='flex items-center gap-2'>
        <span
          aria-label='M-Pesa accepted'
          className='flex h-7 w-14 items-center justify-center rounded-lg bg-brand-mpesa text-[9px] font-black tracking-wider text-white'
        >
          M-PESA
        </span>
        <span
          aria-label='PayPal accepted'
          className='flex h-7 w-14 items-center justify-center rounded-lg bg-brand-paypal text-white'
        >
          <TbBrandPaypal className='h-4 w-4' aria-hidden='true' />
        </span>
      </div>

      <div className='grid grid-cols-3 gap-2 border-t border-border/30 pt-3 text-[10px] font-medium text-ink-muted'>
        <span className='flex items-center gap-1.5'>
          <TbShieldCheck
            className='h-3.5 w-3.5 shrink-0 text-primary'
            aria-hidden='true'
          />
          Warranty backed
        </span>
        <span className='flex items-center gap-1.5'>
          <TbRefresh
            className='h-3.5 w-3.5 shrink-0 text-primary'
            aria-hidden='true'
          />
          Easy returns
        </span>
        <span className='flex items-center gap-1.5'>
          <TbTruck
            className='h-3.5 w-3.5 shrink-0 text-primary'
            aria-hidden='true'
          />
          Fast delivery
        </span>
      </div>
    </div>
  )
}
