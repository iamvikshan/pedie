"use client"

import { submitOrder } from "@lib/actions/orders"
import { PaypalMark } from "@components/ui/brand-logos"
import { TbLoader2 } from "react-icons/tb"
import { useCallback, useEffect, useRef, useState } from "react"
import { z } from "zod"

export type PaypalPaymentStatus = "idle" | "creating" | "redirecting" | "failed"

export type PaypalPaymentProps = {
  order_id: string
  onSuccess: (paypal_order_id: string) => void
  onError: (error: string) => void
}

const paypalCreateResponseSchema = z.object({
  approval_url: z.string().nullable().optional(),
  paypal_order_id: z.string().nullable().optional(),
  error: z.string().nullable().optional(),
})

const paypalStatusResponseSchema = z.object({
  status: z.string(),
  error: z.string().nullable().optional(),
})

const paypalCaptureResponseSchema = z.object({
  status: z.string(),
  error: z.string().nullable().optional(),
})

export function PaypalPayment({
  order_id,
  onSuccess,
  onError,
}: PaypalPaymentProps) {
  const [status, setStatus] = useState<PaypalPaymentStatus>("idle")
  const [message, setMessage] = useState("")
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      if (abortRef.current) {
        abortRef.current.abort()
        abortRef.current = null
      }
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
        onError(freeze.error)
        return
      }

      setMessage("Creating PayPal order...")
      const res = await fetch("/api/payments/paypal/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id }),
      })

      const rawData = (await res.json()) as unknown
      const data = paypalCreateResponseSchema.parse(rawData)
      if (!res.ok)
        throw new Error(data.error ?? "Failed to create PayPal order")

      if (data.approval_url) {
        setStatus("redirecting")
        setMessage("Redirecting to PayPal...")
        // Open PayPal in a popup
        const popup = window.open(
          data.approval_url,
          "paypal-checkout",
          "width=500,height=700,scrollbars=yes",
        )

        if (!popup) {
          // Fallback to redirect if popup blocked
          window.location.href = data.approval_url
          return
        }

        // Poll for popup closure
        timerRef.current = setInterval(() => {
          void (async () => {
            if (popup.closed) {
              if (timerRef.current) {
                clearInterval(timerRef.current)
                timerRef.current = null
              }

              const controller = new AbortController()
              abortRef.current = controller

              // Check payment status instead of capturing (redirect handler captures)
              try {
                const statusRes = await fetch(
                  `/api/payments/paypal/status?paypalOrderId=${data.paypal_order_id ?? ""}`,
                  { signal: controller.signal },
                )
                const rawStatusData = (await statusRes.json()) as unknown
                const statusData =
                  paypalStatusResponseSchema.parse(rawStatusData)

                if (statusData.status === "COMPLETED") {
                  setStatus("idle")
                  onSuccess(data.paypal_order_id ?? "")
                } else if (statusData.status === "APPROVED") {
                  // Funds not yet captured — trigger capture
                  try {
                    const captureController = new AbortController()
                    abortRef.current = captureController
                    const captureRes = await fetch(
                      "/api/payments/paypal/capture",
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          paypal_order_id: data.paypal_order_id,
                          order_id,
                        }),
                        signal: captureController.signal,
                      },
                    )
                    const rawCaptureData = (await captureRes.json()) as unknown
                    const captureData =
                      paypalCaptureResponseSchema.parse(rawCaptureData)

                    if (captureData.status === "COMPLETED") {
                      setStatus("idle")
                      onSuccess(data.paypal_order_id ?? "")
                    } else {
                      setStatus("failed")
                      const msg = "Payment capture failed. Please try again."
                      setMessage(msg)
                      onError(msg)
                    }
                  } catch (err) {
                    if ((err as Error).name === "AbortError") return
                    setStatus("failed")
                    const msg = "Failed to capture payment"
                    setMessage(msg)
                    onError(msg)
                  }
                } else {
                  setStatus("failed")
                  const msg = "Payment was not completed. Please try again."
                  setMessage(msg)
                  onError(msg)
                }
              } catch (err) {
                if ((err as Error).name === "AbortError") return
                setStatus("failed")
                const msg = "Failed to verify payment status"
                setMessage(msg)
                onError(msg)
              }
            }
          })()
        }, 1000)
      } else {
        throw new Error("No PayPal approval URL received")
      }
    } catch (error) {
      setStatus("failed")
      const msg =
        error instanceof Error ? error.message : "PayPal payment failed"
      setMessage(msg)
      onError(msg)
    }
  }, [order_id, onSuccess, onError])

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
              ? "bg-error-bg text-error"
              : "bg-info-bg text-info"
          }`}
        >
          {isBusy ? (
            <span className='flex items-center gap-2'>
              <TbLoader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
              {message}
            </span>
          ) : (
            message
          )}
        </div>
      )}

      {/* Canonical PayPal button: brand gold with the real PayPal mark, no
          explainer. Gold carries its own background, so it reads correctly in
          both light and dark themes. */}
      <button
        type='button'
        onClick={handlePayClick}
        disabled={isBusy}
        aria-label='Pay with PayPal'
        className='flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand-paypal-gold font-bold text-brand-paypal shadow-md transition-all duration-200 hover:bg-brand-paypal-gold/90 hover:shadow-lg active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-paypal-gold/60 disabled:pointer-events-none disabled:opacity-60'
      >
        {isBusy ? (
          <>
            <TbLoader2 className='h-5 w-5 animate-spin' aria-hidden='true' />
            <span>
              {status === "redirecting" ? "Opening PayPal…" : "Processing…"}
            </span>
          </>
        ) : status === "failed" ? (
          <span>Retry with PayPal</span>
        ) : (
          <PaypalMark height={22} />
        )}
      </button>
    </div>
  )
}
