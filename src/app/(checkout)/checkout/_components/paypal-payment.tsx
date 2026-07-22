"use client"

import { Button } from "@components/ui/button"
import { submitOrder } from "@lib/actions/orders"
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

  return (
    <div className='space-y-4'>
      <div className='rounded-lg border border-border bg-surface-variant p-4'>
        <p className='text-sm text-ink-muted'>
          You will be redirected to PayPal to complete your deposit payment.
        </p>
      </div>

      {message && (
        <div
          className={`rounded-lg p-3 text-sm ${
            status === "failed"
              ? "bg-error-bg text-error"
              : "bg-info-bg text-info"
          }`}
        >
          {(status === "creating" || status === "redirecting") && (
            <div className='flex items-center gap-2'>
              <svg
                className='h-4 w-4 animate-spin'
                viewBox='0 0 24 24'
                fill='none'
                aria-hidden='true'
              >
                <circle
                  className='opacity-25'
                  cx='12'
                  cy='12'
                  r='10'
                  stroke='currentColor'
                  strokeWidth='4'
                />
                <path
                  className='opacity-75'
                  fill='currentColor'
                  d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z'
                />
              </svg>
              {message}
            </div>
          )}
          {status === "failed" && message}
        </div>
      )}

      <Button
        variant='checkout'
        className='w-full'
        onClick={handlePayClick}
        disabled={status === "creating" || status === "redirecting"}
      >
        {status === "creating"
          ? "Creating Order..."
          : status === "redirecting"
            ? "Opening PayPal..."
            : status === "failed"
              ? "Retry with PayPal"
              : "Pay with PayPal"}
      </Button>
    </div>
  )
}
