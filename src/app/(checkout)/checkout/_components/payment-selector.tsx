"use client"

import { useCallback } from "react"
import type { z } from "zod"
import { TbBrandPaypal, TbCircleCheckFilled } from "react-icons/tb"
import { publicPaymentMethodSchema } from "@/schemas/supazod"
import { MPESA_ENABLED, PAYPAL_ENABLED } from "@/config"

export type PaymentMethod = z.infer<typeof publicPaymentMethodSchema>

export type PaymentSelectorProps = {
  selected: PaymentMethod | null
  onSelect: (method: PaymentMethod) => void
}

/**
 * Payment method chooser. One row per method. Rendering is DB-agnostic —
 * a method disappears from the list when its `NEXT_PUBLIC_*_ENABLED` flag
 * is false (build-time). Brand chip uses the vendor's own color token from
 * globals.css (`--color-brand-mpesa`, `--color-brand-paypal`).
 */
export function PaymentSelector({ selected, onSelect }: PaymentSelectorProps) {
  const handleSelectMpesa = useCallback(() => {
    onSelect("mpesa")
  }, [onSelect])

  const handleSelectPaypal = useCallback(() => {
    onSelect("paypal")
  }, [onSelect])

  return (
    <div className='flex flex-col gap-3'>
      {MPESA_ENABLED && (
        <MethodButton
          selected={selected === "mpesa"}
          onClick={handleSelectMpesa}
          title='M-Pesa'
          subtitle='Pay via STK Push to your phone'
          chip={
            <span
              aria-hidden='true'
              className='flex h-10 w-14 items-center justify-center rounded-xl bg-brand-mpesa text-[10px] font-black tracking-wider text-white'
            >
              M-PESA
            </span>
          }
        />
      )}

      {PAYPAL_ENABLED && (
        <MethodButton
          selected={selected === "paypal"}
          onClick={handleSelectPaypal}
          title='PayPal'
          subtitle='Pay with your PayPal account or card'
          chip={
            <span
              aria-hidden='true'
              className='flex h-10 w-14 items-center justify-center rounded-xl bg-brand-paypal text-white'
            >
              <TbBrandPaypal className='h-5 w-5' />
            </span>
          }
        />
      )}

      {!MPESA_ENABLED && !PAYPAL_ENABLED && (
        <p className='rounded-3xl border border-border/50 bg-surface-variant/50 p-4 text-center text-sm text-ink-muted'>
          No payment methods are available right now. Please check back shortly.
        </p>
      )}
    </div>
  )
}

type MethodButtonProps = {
  selected: boolean
  onClick: () => void
  title: string
  subtitle: string
  chip: React.ReactNode
}

function MethodButton({
  selected,
  onClick,
  title,
  subtitle,
  chip,
}: MethodButtonProps) {
  return (
    <button
      type='button'
      onClick={onClick}
      aria-pressed={selected}
      className={`group flex w-full items-center gap-4 rounded-3xl border p-4 text-left transition-all duration-200 active:scale-[0.99] ${
        selected
          ? "border-primary bg-primary/5 shadow-sm"
          : "border-border bg-surface hover:border-ink/30 hover:bg-surface-variant/40"
      }`}
    >
      {chip}
      <div className='flex flex-1 flex-col gap-0.5'>
        <p className='font-heading text-base font-bold text-ink'>{title}</p>
        <p className='text-sm text-ink-muted'>{subtitle}</p>
      </div>
      <TbCircleCheckFilled
        aria-hidden='true'
        className={`h-6 w-6 shrink-0 transition-opacity duration-200 ${
          selected ? "text-primary opacity-100" : "text-ink-muted/20 opacity-0"
        }`}
      />
    </button>
  )
}
