"use client"

import { useCallback } from "react"
import type { z } from "zod"
import { publicPaymentMethodSchema } from "@/schemas/supazod"

export type PaymentMethod = z.infer<typeof publicPaymentMethodSchema>

export type PaymentSelectorProps = {
  selected: PaymentMethod | null
  onSelect: (method: PaymentMethod) => void
}

export function PaymentSelector({ selected, onSelect }: PaymentSelectorProps) {
  const handleSelectMpesa = useCallback(() => {
    onSelect("mpesa")
  }, [onSelect])

  const handleSelectPaypal = useCallback(() => {
    onSelect("paypal")
  }, [onSelect])

  return (
    <div className='space-y-3'>
      <h2 className='text-lg font-semibold text-ink'>Payment Method</h2>

      <button
        type='button'
        onClick={handleSelectMpesa}
        className={`flex w-full items-center gap-4 rounded-lg border p-4 text-left transition-colors ${
          selected === "mpesa"
            ? "border-primary bg-primary/10"
            : "border-border bg-surface-variant hover:border-ink-muted"
        }`}
      >
        <div className='flex h-10 w-10 items-center justify-center rounded-full bg-success text-on-primary text-sm font-bold'>
          M
        </div>
        <div>
          <p className='font-medium text-ink'>M-Pesa</p>
          <p className='text-sm text-ink-muted'>
            Pay via STK Push to your phone
          </p>
        </div>
        {selected === "mpesa" && (
          <svg
            className='ml-auto h-5 w-5 text-primary'
            fill='currentColor'
            viewBox='0 0 20 20'
            aria-hidden='true'
          >
            <path
              fillRule='evenodd'
              d='M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z'
              clipRule='evenodd'
            />
          </svg>
        )}
      </button>

      <button
        type='button'
        onClick={handleSelectPaypal}
        className={`flex w-full items-center gap-4 rounded-lg border p-4 text-left transition-colors ${
          selected === "paypal"
            ? "border-primary bg-primary/10"
            : "border-border bg-surface-variant hover:border-ink-muted"
        }`}
      >
        <div className='flex h-10 w-10 items-center justify-center rounded-full bg-info text-on-primary text-sm font-bold'>
          P
        </div>
        <div>
          <p className='font-medium text-ink'>PayPal</p>
          <p className='text-sm text-ink-muted'>Pay with your PayPal account</p>
        </div>
        {selected === "paypal" && (
          <svg
            className='ml-auto h-5 w-5 text-primary'
            fill='currentColor'
            viewBox='0 0 20 20'
            aria-hidden='true'
          >
            <path
              fillRule='evenodd'
              d='M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z'
              clipRule='evenodd'
            />
          </svg>
        )}
      </button>
    </div>
  )
}
