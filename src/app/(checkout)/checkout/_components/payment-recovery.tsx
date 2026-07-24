"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import {
  TbAlertTriangle,
  TbCreditCard,
  TbRefresh,
  TbX,
  TbLoader,
} from "react-icons/tb"
import { Button } from "@components/ui/button"
import { cancelOrder } from "@lib/actions/orders"
import { MpesaPayment } from "./mpesa-payment"
import { PaypalPayment } from "./paypal-payment"
import { MPESA_ENABLED, PAYPAL_ENABLED } from "@/config"
import { formatPrice } from "@/lib/format"

type PaymentRecoveryProps = {
  orderId: string
  orderNumber: string | null
  totalAmount: number
  amountDueNow: number
  paymentMethod: string | null
  contactPhone: string | null
}

function PaymentRetryForm({
  orderId,
  amountDueNow,
  paymentMethod,
  contactPhone,
  onMpesaSuccess,
  onPaypalSuccess,
  onError,
}: {
  orderId: string
  amountDueNow: number
  paymentMethod: string | null
  contactPhone: string | null
  onMpesaSuccess: (receiptNumber: string) => void
  onPaypalSuccess: (paypalOrderId: string) => void
  onError: (err: string) => void
}) {
  if (paymentMethod === "mpesa" && MPESA_ENABLED) {
    return (
      <MpesaPayment
        amount={amountDueNow}
        order_id={orderId}
        phone={contactPhone}
        onSuccess={onMpesaSuccess}
        onError={onError}
      />
    )
  }

  if (paymentMethod === "paypal" && PAYPAL_ENABLED) {
    return (
      <PaypalPayment
        order_id={orderId}
        onSuccess={onPaypalSuccess}
        onError={onError}
      />
    )
  }

  return (
    <div className='rounded-xl bg-error-bg text-error p-4 text-sm font-medium border border-error/20'>
      This payment method is currently unavailable. Please contact support or
      cancel the order.
    </div>
  )
}

export function PaymentRecovery({
  orderId,
  orderNumber,
  totalAmount,
  amountDueNow,
  paymentMethod,
  contactPhone,
}: PaymentRecoveryProps) {
  const order = {
    id: orderId,
    order_number: orderNumber,
    total_amount: totalAmount,
    amount_due_now: amountDueNow,
    payment_method: paymentMethod,
    contact_phone: contactPhone,
  }

  const router = useRouter()
  const [isCancelling, setIsCancelling] = useState(false)
  const [showRetry, setShowRetry] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCancel = useCallback(async () => {
    setIsCancelling(true)
    setError(null)
    try {
      const res = await cancelOrder(order.id)
      if (res.success) {
        router.refresh()
      } else {
        setError(res.error)
      }
    } catch (err) {
      console.error("Cancel order error:", err)
      setError("An unexpected error occurred while cancelling.")
    } finally {
      setIsCancelling(false)
    }
  }, [order.id, router])

  const handleMpesaSuccess = useCallback(
    (receiptNumber: string) => {
      router.push(
        `/checkout/confirmation?orderId=${order.id}&receipt=${receiptNumber}`,
      )
    },
    [order.id, router],
  )

  const handlePaypalSuccess = useCallback(
    (paypalOrderId: string) => {
      router.push(
        `/checkout/confirmation?orderId=${order.id}&paypalId=${paypalOrderId}`,
      )
    },
    [order.id, router],
  )

  const handlePaymentError = useCallback((err: string) => {
    setError(err)
    setShowRetry(false)
  }, [])

  const handleShowRetryTrue = useCallback(() => {
    setShowRetry(true)
  }, [])

  const handleShowRetryFalse = useCallback(() => {
    setShowRetry(false)
  }, [])

  const handleCancelClick = useCallback(() => {
    void handleCancel()
  }, [handleCancel])

  const formattedTotal = formatPrice(order.total_amount)

  const formattedDeposit = formatPrice(order.amount_due_now)

  const paymentMethodLabel =
    order.payment_method === "mpesa"
      ? "M-Pesa"
      : order.payment_method === "paypal"
        ? "PayPal"
        : "Unknown"

  return (
    <div className='rounded-3xl border border-warning/30 bg-surface p-6 shadow-md transition-all duration-300 animate-fadeIn space-y-6'>
      {/* Banner Header */}
      <div className='flex items-start gap-4'>
        <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-warning/10 text-warning animate-pulse'>
          <TbAlertTriangle className='h-6 w-6' />
        </div>
        <div className='flex-1'>
          <h3 className='text-lg font-bold tracking-tight text-ink'>
            Incomplete Payment Detected
          </h3>
          <p className='text-sm text-ink-muted mt-1 leading-relaxed'>
            You have a pending order that is currently holding stock. To
            continue shopping, please complete your secure deposit payment or
            cancel the order.
          </p>
        </div>
      </div>

      {/* Order Details Grid */}
      <div className='grid grid-cols-2 gap-4 rounded-2xl bg-surface-variant/30 p-4 border border-border/10 text-sm'>
        <div>
          <span className='text-ink-muted block text-xs font-semibold uppercase tracking-wider'>
            Order Number
          </span>
          <span className='font-bold text-ink mt-0.5 block'>
            {order.order_number ?? "N/A"}
          </span>
        </div>
        <div>
          <span className='text-ink-muted block text-xs font-semibold uppercase tracking-wider'>
            Selected Method
          </span>
          <span className='font-bold text-ink mt-0.5 block'>
            {paymentMethodLabel}
          </span>
        </div>
        <div>
          <span className='text-ink-muted block text-xs font-semibold uppercase tracking-wider'>
            Deposit Amount Due
          </span>
          <span className='font-bold text-primary text-base mt-0.5 block'>
            {formattedDeposit}
          </span>
        </div>
        <div>
          <span className='text-ink-muted block text-xs font-semibold uppercase tracking-wider'>
            Order Total
          </span>
          <span className='font-semibold text-ink mt-0.5 block'>
            {formattedTotal}
          </span>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className='rounded-xl bg-error-bg text-error p-4 text-sm font-medium border border-error/20 flex items-center gap-2'>
          <TbX className='h-5 w-5 shrink-0' />
          <span>{error}</span>
        </div>
      )}

      {/* Conditional Retry Area */}
      {showRetry ? (
        <div className='border-t border-border/30 pt-6 animate-fadeIn space-y-4'>
          <div className='flex justify-between items-center mb-2'>
            <h4 className='text-sm font-bold text-ink flex items-center gap-1.5'>
              <TbCreditCard className='h-4 w-4 text-primary' />
              Complete Payment via {paymentMethodLabel}
            </h4>
            <Button
              variant='ghost'
              size='sm'
              className='text-ink-muted hover:text-ink'
              onClick={handleShowRetryFalse}
            >
              Back
            </Button>
          </div>

          <PaymentRetryForm
            orderId={orderId}
            amountDueNow={amountDueNow}
            paymentMethod={paymentMethod}
            contactPhone={contactPhone}
            onMpesaSuccess={handleMpesaSuccess}
            onPaypalSuccess={handlePaypalSuccess}
            onError={handlePaymentError}
          />
        </div>
      ) : (
        /* Call to Action Buttons */
        <div className='flex flex-wrap gap-3 pt-2 border-t border-border/10'>
          <Button
            className='flex-1 gap-2 rounded-2xl h-11 text-sm font-semibold'
            onClick={handleShowRetryTrue}
            disabled={isCancelling}
          >
            <TbRefresh className='h-4 w-4' />
            Retry Payment
          </Button>

          <Button
            variant='outline'
            className='flex-1 gap-2 rounded-2xl h-11 text-sm font-semibold hover:bg-error-bg hover:text-error hover:border-error/30'
            onClick={handleCancelClick}
            disabled={isCancelling}
          >
            {isCancelling ? (
              <>
                <TbLoader className='h-4 w-4 animate-spin' />
                Cancelling...
              </>
            ) : (
              <>
                <TbX className='h-4 w-4' />
                Cancel Order
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  )
}
