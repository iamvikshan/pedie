"use client"

import { Alert } from "@components/ui/alert"
import { Button } from "@components/ui/button"
import { formatPrice } from "@/lib/format"
import { Input } from "@/components/ui/inputs/field"
import { Spinner } from "@/app/_account/account/_components/spinner"
import { formatPhoneForDaraja } from "@lib/payments/mpesa"
import { submitOrder } from "@lib/actions/orders"
import { useCallback, useEffect, useRef, useState } from "react"
import { z } from "zod"

export type MpesaPaymentStatus =
  | "idle"
  | "sending"
  | "polling"
  | "success"
  | "failed"

export type MpesaPaymentProps = {
  amount: number
  order_id: string
  phone?: string | null
  onSuccess: (receipt_number: string) => void
  onError: (error: string) => void
}

const stkPushResponseSchema = z.object({
  CheckoutRequestID: z.string(),
  error: z.string().nullable().optional(),
})

const stkStatusResponseSchema = z.object({
  ResultCode: z.union([z.string(), z.number()]).nullable().optional(),
  MpesaReceiptNumber: z.string().nullable().optional(),
  ResultDesc: z.string().nullable().optional(),
})

export function MpesaPayment({
  amount,
  order_id,
  phone: initialPhone,
  onSuccess,
  onError,
}: MpesaPaymentProps) {
  const [phone, setPhone] = useState(initialPhone ?? "")
  const [status, setStatus] = useState<MpesaPaymentStatus>("idle")
  const [message, setMessage] = useState("")
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const checkoutIdRef = useRef<string>("")

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [])

  const handlePay = useCallback(async () => {
    if (!phone.trim()) {
      setMessage("Enter your M-Pesa phone number")
      return
    }

    setStatus("sending")
    setMessage("Confirming your order...")

    try {
      // Freeze-on-pay: the order stayed an editable bag until now. Freeze it to
      // payment_due (idempotent) right before initiating the gateway.
      const freeze = await submitOrder(order_id)
      if (!freeze.success) {
        setStatus("failed")
        setMessage(freeze.error)
        onError(freeze.error)
        return
      }

      setMessage("Sending STK Push to your phone...")
      const res = await fetch("/api/payments/mpesa/stkpush", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: formatPhoneForDaraja(phone),
          order_id,
        }),
      })

      const rawData = (await res.json()) as unknown
      const data = stkPushResponseSchema.parse(rawData)
      if (!res.ok) throw new Error(data.error ?? "STK Push failed")

      checkoutIdRef.current = data.CheckoutRequestID
      setStatus("polling")
      setMessage("Check your phone and enter your M-Pesa PIN...")

      // Poll for status every 5 seconds, max 12 times (60s)
      let attempts = 0
      pollRef.current = setInterval(() => {
        void (async () => {
          attempts++
          if (attempts > 12) {
            if (pollRef.current) {
              clearInterval(pollRef.current)
              pollRef.current = null
            }
            setStatus("failed")
            setMessage("Payment timed out. Please try again.")
            onError("Payment timed out")
            return
          }

          try {
            const statusRes = await fetch(
              `/api/payments/mpesa/status?checkoutRequestId=${checkoutIdRef.current}`,
            )
            const rawStatusData = (await statusRes.json()) as unknown
            const statusData = stkStatusResponseSchema.parse(rawStatusData)

            if (statusData.ResultCode === "0" || statusData.ResultCode === 0) {
              if (pollRef.current) {
                clearInterval(pollRef.current)
                pollRef.current = null
              }
              setStatus("success")
              setMessage("Payment successful!")
              onSuccess(statusData.MpesaReceiptNumber ?? checkoutIdRef.current)
            } else if (
              statusData.ResultCode != null &&
              Number(statusData.ResultCode) !== 0
            ) {
              if (pollRef.current) {
                clearInterval(pollRef.current)
                pollRef.current = null
              }
              setStatus("failed")
              setMessage(statusData.ResultDesc ?? "Payment failed")
              onError(statusData.ResultDesc ?? "Payment failed")
            }
          } catch {
            // Continue polling on network errors
          }
        })()
      }, 5000)
    } catch (error) {
      setStatus("failed")
      setMessage(error instanceof Error ? error.message : "Payment failed")
      onError(error instanceof Error ? error.message : "Payment failed")
    }
  }, [phone, order_id, onSuccess, onError])

  const handlePhoneChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setPhone(e.target.value)
    },
    [],
  )

  const handlePayClick = useCallback(() => {
    void handlePay()
  }, [handlePay])

  const messageVariant =
    status === "success" ? "success" : status === "failed" ? "error" : "info"

  return (
    <div className='space-y-4'>
      <div>
        <label
          htmlFor='mpesa-phone'
          className='block text-sm font-medium text-ink-muted mb-1'
        >
          M-Pesa Phone Number
        </label>
        <Input
          id='mpesa-phone'
          type='tel'
          placeholder='+254 7XX XXX XXX'
          value={phone}
          onChange={handlePhoneChange}
          disabled={status !== "idle" && status !== "failed"}
        />
      </div>

      {message && (
        <Alert variant={messageVariant}>
          {status === "polling" && (
            <div className='flex items-center gap-2'>
              <Spinner aria-hidden='true' size='sm' />
              {message}
            </div>
          )}
          {status !== "polling" && message}
        </Alert>
      )}

      <Button
        variant='checkout'
        className='w-full'
        onClick={handlePayClick}
        disabled={
          status === "sending" || status === "polling" || status === "success"
        }
      >
        {status === "sending"
          ? "Sending..."
          : status === "polling"
            ? "Waiting for Payment..."
            : status === "success"
              ? "Paid ✓"
              : status === "failed"
                ? "Retry Payment"
                : `Pay ${formatPrice(amount)} with M-Pesa`}
      </Button>
    </div>
  )
}
