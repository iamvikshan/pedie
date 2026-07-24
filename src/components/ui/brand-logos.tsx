import Image from "next/image"

/**
 * Real vendor payment marks — the official M-Pesa and PayPal SVGs served from
 * /public/images. They render as <Image unoptimized> so their brand colors
 * appear verbatim: these lockups must never be recolored per brand guidelines.
 *
 * Both marks are multi-color and designed for light backgrounds, so
 * theme-responsiveness is handled by BrandPlate — a light chip that keeps them
 * legible on dark surfaces too — rather than by tinting the art. Each mark is
 * sized by an explicit `height` (width derived from the artwork's aspect
 * ratio) so there is no CSS aspect-ratio distortion warning.
 */

const PAYPAL_ASPECT = 170 / 48
const MPESA_ASPECT = 512 / 273

export function PaypalMark({ height = 20 }: { height?: number }) {
  return (
    <Image
      src='/images/paypal.svg'
      alt='PayPal'
      width={Math.round(height * PAYPAL_ASPECT)}
      height={height}
      unoptimized
      priority
    />
  )
}

export function MpesaMark({ height = 22 }: { height?: number }) {
  return (
    <Image
      src='/images/mpesa.svg'
      alt='M-Pesa'
      width={Math.round(height * MPESA_ASPECT)}
      height={height}
      unoptimized
      priority
    />
  )
}

const LIPA_MPESA_ASPECT = 466.6 / 85.3

/**
 * The "Lipa na M-Pesa" lockup — a distinct asset from MpesaMark (neither
 * replaces the other). Green on its intended light ground; never recolored, so
 * it belongs on a light button rather than the storefront green.
 */
export function LipaNaMpesaMark({ height = 24 }: { height?: number }) {
  return (
    <Image
      src='/images/lipa-na-mpesa.svg'
      alt='Lipa na M-Pesa'
      width={Math.round(height * LIPA_MPESA_ASPECT)}
      height={height}
      unoptimized
      priority
    />
  )
}

/**
 * A light "chip" that backs a full-color brand mark so it stays legible in both
 * light and dark themes. Intentionally white in dark mode — brand marks read on
 * their intended light ground, the way card-network logos do at premium
 * checkouts.
 * @param children the brand mark to frame.
 * @param className extra classes for spacing/sizing at the call site.
 * @param label accessible label describing the framed mark.
 */
export function BrandPlate({
  children,
  className = "",
  label,
}: {
  children: React.ReactNode
  className?: string
  label?: string
}) {
  return (
    <span
      aria-label={label}
      className={`inline-flex items-center justify-center rounded-lg border border-border/70 bg-white px-2.5 py-1.5 shadow-sm ${className}`}
    >
      {children}
    </span>
  )
}
