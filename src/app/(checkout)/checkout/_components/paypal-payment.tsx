"use client"

import { api } from "@lib/api/client"
import { submitOrder } from "@lib/api/orders"
import { PaypalMark } from "@components/ui/brand-logos"
import { getPaymentError, paypalCreateResponseSchema } from "@schemas/payment"
import { IconLoader2 } from "@tabler/icons-react"
import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"

// INTENTIONAL: Transient local UI button state machine, not a database domain model.
export type PaypalCheckoutPhase = "idle" | "creating" | "redirecting" | "failed"

export type PaypalPaymentProps = {
  order_id: string
  onError?: ((error: string) => void) | undefined
  onStatusChange?: ((status: PaypalCheckoutPhase) => void) | undefined
}

export function PaypalPayment({
  order_id,
  onError,
  onStatusChange,
}: PaypalPaymentProps) {
  const [status, setStatus] = useState<PaypalCheckoutPhase>("idle")
  const [message, setMessage] = useState("")

  useEffect(() => {
    onStatusChange?.(status)
  }, [status, onStatusChange])

  useEffect(() => {
    const resetOnRestore = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      setStatus("idle")
      setMessage("")
    }
    window.addEventListener("pageshow", resetOnRestore)
    return () => {
      window.removeEventListener("pageshow", resetOnRestore)
    }
  }, [])

  const handlePay = useCallback(async () => {
    setStatus("creating")
    setMessage("Confirming your order...")

    try {
      // Freeze-on-pay: the order stayed an editable bag until now. Freeze it to
      // payment_due (idempotent) right before creating the PayPal order.
      const freeze = await submitOrder(order_id)
      if (!freeze.success) {
        setStatus("failed")
        setMessage(freeze.error)
        onError?.(freeze.error)
        return
      }

      setMessage("Creating PayPal order...")
      const res: Pick<Response, "ok" | "status" | "json"> =
        await api.api.payments.paypal.create.$post({
          json: { order_id },
        })

      const rawData: unknown = await res.json()
      if (!res.ok) {
        throw new Error(
          getPaymentError(rawData, "Failed to create PayPal order"),
        )
      }
      const parsedCreate = paypalCreateResponseSchema.safeParse(rawData)
      if (!parsedCreate.success) {
        throw new Error("Invalid PayPal create response")
      }
      const data = parsedCreate.data

      if (data.approval_url) {
        setStatus("redirecting")
        setMessage("Redirecting to PayPal...")
        window.location.href = data.approval_url
      } else {
        throw new Error("No PayPal approval URL received")
      }
    } catch (error) {
      console.error({
        error,
        context: {
          function: "PaypalPayment.handlePay",
          order_id,
          condition: "paypal order creation failed",
        },
      })
      setStatus("failed")
      const msg =
        error instanceof Error ? error.message : "PayPal payment failed"
      setMessage(msg)
      onError?.(msg)
    }
  }, [order_id, onError])

  const handlePayClick = useCallback(() => {
    void handlePay()
  }, [handlePay])

  const isBusy = status === "creating" || status === "redirecting"

  return (
    <div className='space-y-3'>
      {message && (status === "failed" || isBusy) && (
        <div
          className={`rounded-xl p-3 text-sm ${
            status === "failed"
              ? "bg-destructive/15 text-destructive border border-destructive/30"
              : "bg-info/15 text-info border border-info/30"
          }`}
        >
          {isBusy ? (
            <span className='flex items-center gap-2'>
              <IconLoader2
                className='h-4 w-4 animate-spin'
                aria-hidden='true'
              />
              {message}
            </span>
          ) : (
            message
          )}
        </div>
      )}

      {/* Canonical PayPal button: brand gold with the real PayPal mark */}
      <Button
        type='button'
        onClick={handlePayClick}
        disabled={isBusy}
        aria-label='Pay with PayPal'
        className='flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand-paypal-gold font-bold text-brand-paypal shadow-md transition-all duration-200 hover:bg-brand-paypal-gold/90 hover:shadow-lg active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-paypal-gold/60 disabled:pointer-events-none disabled:opacity-60'
      >
        {isBusy ? (
          <>
            <IconLoader2 className='h-5 w-5 animate-spin' aria-hidden='true' />
            <span>
              {status === "redirecting" ? "Opening PayPal…" : "Processing…"}
            </span>
          </>
        ) : status === "failed" ? (
          <span>Retry with PayPal</span>
        ) : (
          <PaypalMark height={22} />
        )}
      </Button>
    </div>
  )
}
