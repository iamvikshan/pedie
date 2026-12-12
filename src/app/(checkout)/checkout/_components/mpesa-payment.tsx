"use client"

import { Alert } from "@components/ui/alert"
import { Button } from "@/components/ui/button"
import { LipaNaMpesaMark } from "@components/ui/brand-logos"
import { formatPrice } from "@/lib/format"
import { Input } from "@/components/ui/input"
import { Spinner } from "@components/ui/spinner"
import { formatPhoneForDaraja } from "@lib/payments/mpesa"
import { api } from "@lib/api/client"
import { submitOrder } from "@lib/api/orders"
import type { z } from "@schemas/supazod"
import {
  getPaymentError,
  paymentErrorResponseSchema,
  stkPushResponseSchema,
  stkStatusResponseSchema,
} from "@schemas/payment"
import { useCallback, useEffect, useRef, useState } from "react"

// INTENTIONAL: Transient local UI button state machine, not a database domain model.
export type MpesaCheckoutPhase =
  | "idle"
  | "sending"
  | "polling"
  | "success"
  | "failed"
  | "terminal"

export type MpesaPaymentProps = {
  amount: number
  order_id: string
  phone?: string | null
  initialCheckoutRequestId?: string | null
  initialReconciliationLocked?: boolean
  onSuccess: (receipt_number: string) => void
  onTerminal?: ((message: string) => void) | undefined
  onError?: ((error: string) => void) | undefined
  onStatusChange?: ((status: MpesaCheckoutPhase) => void) | undefined
  onAttemptRefundRequired?:
    | (() => Promise<boolean> | boolean | Promise<void> | void)
    | undefined
}

type MpesaCallbacks = {
  setStatus: (s: MpesaCheckoutPhase) => void
  setMessage: (m: string) => void
  onSuccess: (receiptNumber: string) => void
  onTerminal?: ((message: string) => void) | undefined
  onError?: ((error: string) => void) | undefined
  onAttemptRefundRequired?:
    | (() => Promise<boolean> | boolean | Promise<void> | void)
    | undefined
}

function variantForStatus(status: MpesaCheckoutPhase) {
  if (status === "success") return "success" as const
  if (status === "failed" || status === "terminal") return "error" as const
  return "info" as const
}

function stopMpesaPolling(
  pollRef: React.RefObject<ReturnType<typeof setInterval> | null>,
): void {
  if (!pollRef.current) return
  clearInterval(pollRef.current)
  pollRef.current = null
}

function failMpesaPolling(
  pollRef: React.RefObject<ReturnType<typeof setInterval> | null>,
  callbacks: MpesaCallbacks,
  msg: string,
  terminal = false,
): void {
  stopMpesaPolling(pollRef)
  callbacks.setStatus(terminal ? "terminal" : "failed")
  callbacks.setMessage(msg)
  if (terminal) callbacks.onTerminal?.(msg)
  else callbacks.onError?.(msg)
}

function isTerminalNonPayableStatus(
  statusData: z.infer<typeof stkStatusResponseSchema>,
): boolean {
  if (
    statusData.order_status === "cancelled" ||
    statusData.order_status === "refunded" ||
    statusData.settlement_status === "failed"
  ) {
    return true
  }
  return (
    statusData.order_status === "processing" &&
    statusData.settlement_status !== "settled" &&
    !statusData.MpesaReceiptNumber
  )
}

export function handleMpesaPollResult(
  statusData: z.infer<typeof stkStatusResponseSchema>,
  checkoutRequestId: string,
  pollRef: React.RefObject<ReturnType<typeof setInterval> | null>,
  callbacks: MpesaCallbacks,
): void {
  if (statusData.order_status === "paid_refund_required") {
    failMpesaPolling(
      pollRef,
      callbacks,
      "Your payment was received but the order can no longer be completed. Our team will review it for a refund.",
      true,
    )
    return
  }
  if (statusData.settlement_status === "refund_required") {
    stopMpesaPolling(pollRef)
    if (!callbacks.onAttemptRefundRequired) {
      failMpesaPolling(
        pollRef,
        callbacks,
        "Your payment was received but the order can no longer be completed. Our team will review it for a refund.",
        true,
      )
      return
    }
    callbacks.setStatus("polling")
    callbacks.setMessage(
      "This payment attempt was flagged for refund. Refreshing your order status...",
    )
    void (async () => {
      try {
        const refreshed = await callbacks.onAttemptRefundRequired?.()
        if (refreshed === false) {
          failMpesaPolling(
            pollRef,
            callbacks,
            "Your payment was received but the order can no longer be completed. Our team will review it for a refund.",
            true,
          )
        }
      } catch (error) {
        console.error({
          error,
          context: {
            function: "handleMpesaPollResult",
            condition: "attempt refund refresh failed",
          },
        })
        failMpesaPolling(
          pollRef,
          callbacks,
          "Your payment was received but the order can no longer be completed. Our team will review it for a refund.",
          true,
        )
      }
    })()
    return
  }
  if (isTerminalNonPayableStatus(statusData)) {
    failMpesaPolling(
      pollRef,
      callbacks,
      "This order is no longer payable.",
      true,
    )
    return
  }
  if (statusData.settlement_status === "settled") {
    stopMpesaPolling(pollRef)
    callbacks.setStatus("success")
    callbacks.setMessage("Payment successful!")
    callbacks.onSuccess(statusData.MpesaReceiptNumber ?? checkoutRequestId)
    return
  }
  if (statusData.ResultCode === "0" || statusData.ResultCode === 0) {
    callbacks.setMessage("Payment received, finalizing your order...")
    return
  }
  if (statusData.ResultCode != null && Number(statusData.ResultCode) !== 0) {
    failMpesaPolling(
      pollRef,
      callbacks,
      statusData.ResultDesc ?? "Payment failed",
    )
  }
}

export function MpesaPayment({
  amount,
  order_id,
  phone: initialPhone,
  initialCheckoutRequestId,
  initialReconciliationLocked = false,
  onSuccess,
  onTerminal,
  onError,
  onStatusChange,
  onAttemptRefundRequired,
}: MpesaPaymentProps) {
  const [phone, setPhone] = useState(initialPhone ?? "")
  const [status, setStatus] = useState<MpesaCheckoutPhase>("idle")
  const [message, setMessage] = useState("")
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const checkoutIdRef = useRef<string>("")
  const reconciliationLockedRef = useRef(false)

  useEffect(() => {
    onStatusChange?.(status)
  }, [status, onStatusChange])

  const startPolling = useCallback(
    (checkoutRequestId: string, options?: { lockOnTimeout?: boolean }) => {
      stopMpesaPolling(pollRef)
      const isSameCheckoutId = checkoutIdRef.current === checkoutRequestId
      checkoutIdRef.current = checkoutRequestId
      reconciliationLockedRef.current =
        options?.lockOnTimeout ??
        (isSameCheckoutId && reconciliationLockedRef.current)
      setStatus("polling")
      setMessage("Check your phone and enter your M-Pesa PIN...")

      let attempts = 0
      pollRef.current = setInterval(() => {
        void (async () => {
          attempts++
          if (attempts > 12) {
            if (reconciliationLockedRef.current) {
              const msg =
                "Your payment request is being reconciled. Please do not pay again — refresh to check status."
              failMpesaPolling(
                pollRef,
                {
                  setStatus,
                  setMessage,
                  onSuccess,
                  onTerminal,
                  onError,
                  onAttemptRefundRequired,
                },
                msg,
                true,
              )
              return
            }
            failMpesaPolling(
              pollRef,
              {
                setStatus,
                setMessage,
                onSuccess,
                onTerminal,
                onError,
                onAttemptRefundRequired,
              },
              "We couldn't confirm your payment status yet. If you already entered your M-Pesa PIN, wait a moment and refresh before trying again.",
              true,
            )
            return
          }

          try {
            const statusRes: Pick<Response, "ok" | "status" | "json"> =
              await api.api.payments.mpesa.status.$get({
                query: { checkoutRequestId: checkoutIdRef.current },
              })
            const rawStatusData: unknown = await statusRes.json()
            if (!statusRes.ok) {
              throw new Error(
                getPaymentError(rawStatusData, "Payment status unavailable"),
              )
            }
            const statusData = stkStatusResponseSchema.parse(rawStatusData)
            if (!pollRef.current || checkoutIdRef.current !== checkoutRequestId)
              return
            handleMpesaPollResult(statusData, checkoutIdRef.current, pollRef, {
              setStatus,
              setMessage,
              onSuccess,
              onTerminal,
              onError,
              onAttemptRefundRequired,
            })
          } catch (error) {
            console.warn("M-Pesa status poll failed", {
              error,
              context: {
                function: "MpesaPayment.startPolling",
                checkoutRequestId: checkoutIdRef.current,
              },
            })
          }
        })()
      }, 5000)
    },
    [onSuccess, onTerminal, onError, onAttemptRefundRequired],
  )

  useEffect(() => {
    if (initialCheckoutRequestId) {
      startPolling(
        initialCheckoutRequestId,
        initialReconciliationLocked ? { lockOnTimeout: true } : undefined,
      )
    } else if (initialReconciliationLocked) {
      const msg =
        "Your payment request is being reconciled. Please refresh before trying again."
      setStatus("terminal")
      setMessage(msg)
      onTerminal?.(msg)
    }
    return () => {
      stopMpesaPolling(pollRef)
    }
  }, [
    initialCheckoutRequestId,
    initialReconciliationLocked,
    onTerminal,
    startPolling,
  ])

  const handlePay = useCallback(async () => {
    if (!phone.trim()) {
      setMessage("Enter your M-Pesa phone number")
      return
    }

    setStatus("sending")
    setMessage("Confirming your order...")

    try {
      const freeze = await submitOrder(order_id)
      if (!freeze.success) {
        setStatus("failed")
        setMessage(freeze.error)
        onError?.(freeze.error)
        return
      }

      setMessage("Sending STK Push to your phone...")
      const res: Pick<Response, "ok" | "status" | "json"> =
        await api.api.payments.mpesa.stkpush.$post({
          json: {
            phone: formatPhoneForDaraja(phone),
            order_id,
          },
        })

      const rawData: unknown = await res.json()
      if (!res.ok) {
        const parsedError = paymentErrorResponseSchema.safeParse(rawData)
        if (
          parsedError.success &&
          parsedError.data.code === "PAYMENT_RECONCILIATION_REQUIRED"
        ) {
          if (parsedError.data.checkoutRequestId) {
            startPolling(parsedError.data.checkoutRequestId, {
              lockOnTimeout: true,
            })
            setMessage("M-Pesa request sent — verifying your payment status...")
            return
          }
          const msg =
            "Your payment request is being reconciled. Please refresh before trying again."
          setStatus("terminal")
          setMessage(msg)
          onTerminal?.(msg)
          return
        }
        throw new Error(getPaymentError(rawData, "STK Push failed"))
      }
      const data = stkPushResponseSchema.parse(rawData)

      startPolling(data.CheckoutRequestID)
    } catch (error) {
      console.error({
        error,
        context: {
          function: "MpesaPayment.handlePay",
          order_id,
          condition: "mpesa STK push error",
        },
      })
      setStatus("failed")
      setMessage(error instanceof Error ? error.message : "Payment failed")
      onError?.(error instanceof Error ? error.message : "Payment failed")
    }
  }, [phone, order_id, onError, onTerminal, startPolling])

  const handlePhoneChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setPhone(e.target.value)
    },
    [],
  )

  const handlePayClick = useCallback(() => {
    void handlePay()
  }, [handlePay])

  const messageVariant = variantForStatus(status)

  return (
    <div className='flex flex-col gap-4'>
      <div>
        <label
          htmlFor='mpesa-phone'
          className='block text-sm font-medium text-muted-foreground mb-1'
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
              <Spinner aria-hidden='true' className='size-4' />
              {message}
            </div>
          )}
          {status !== "polling" && message}
        </Alert>
      )}

      <Button
        type='button'
        onClick={handlePayClick}
        loading={status === "sending"}
        disabled={status !== "idle" && status !== "failed"}
        aria-label={
          status === "idle" || status === "failed"
            ? `Pay ${formatPrice(amount)} with M-Pesa`
            : undefined
        }
        className='h-14 w-full bg-brand-mpesa hover:bg-brand-mpesa/90 text-white font-bold rounded-2xl'
      >
        {status === "sending" ? (
          "Sending…"
        ) : status === "polling" ? (
          "Waiting for payment…"
        ) : status === "success" ? (
          "Paid"
        ) : status === "terminal" ? (
          "Payment closed"
        ) : status === "failed" ? (
          "Retry payment"
        ) : (
          <LipaNaMpesaMark height={24} />
        )}
      </Button>
    </div>
  )
}
