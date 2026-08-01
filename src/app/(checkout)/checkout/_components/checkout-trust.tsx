import {
  IconLock,
  IconRefresh,
  IconShieldCheck,
  IconTruck,
} from "@tabler/icons-react"
import { BrandPlate, MpesaMark, PaypalMark } from "@components/ui/brand-logos"

/**
 * Checkout reassurance strip (Stripe/Link register): encryption promise, the
 * real accepted-payment marks, and the standing guarantees. Sits at the footer
 * of the checkout column. Static trust copy — no per-order amounts here, so
 * nothing to DB-drive. The brand marks ride on light plates so they stay
 * legible in dark mode.
 */
export function CheckoutTrust() {
  return (
    <div className='rounded-3xl border border-border/50 bg-card/60 p-5'>
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex items-center gap-2 text-sm font-semibold text-foreground'>
          <IconLock className='h-4 w-4 text-primary' aria-hidden='true' />
          Secure checkout — your payment is encrypted
        </div>

        <div className='flex items-center gap-2'>
          <BrandPlate label='M-Pesa accepted'>
            <MpesaMark height={18} />
          </BrandPlate>
          <BrandPlate label='PayPal accepted'>
            <PaypalMark height={16} />
          </BrandPlate>
        </div>
      </div>

      <div className='mt-4 grid grid-cols-1 gap-2 border-t border-border/30 pt-4 text-xs font-medium text-muted-foreground sm:grid-cols-3'>
        <span className='flex items-center gap-1.5'>
          <IconShieldCheck
            className='h-4 w-4 shrink-0 text-primary'
            aria-hidden='true'
          />
          Warranty backed
        </span>
        <span className='flex items-center gap-1.5'>
          <IconRefresh
            className='h-4 w-4 shrink-0 text-primary'
            aria-hidden='true'
          />
          Easy returns
        </span>
        <span className='flex items-center gap-1.5'>
          <IconTruck
            className='h-4 w-4 shrink-0 text-primary'
            aria-hidden='true'
          />
          Fast delivery
        </span>
      </div>
    </div>
  )
}
