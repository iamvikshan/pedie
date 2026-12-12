"use client"

import { Button } from "@/components/ui/button"
import { MPESA_ENABLED, PAYPAL_ENABLED } from "@/config"
import { formatPrice } from "@/lib/format"
import { cancelOrder } from "@lib/api/orders"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  IconAlertTriangle,
  IconCreditCard,
  IconRefresh,
  IconX,
} from "@tabler/icons-react"
import {
  MpesaPayment,
  type MpesaCheckoutPhase,
  type MpesaPaymentProps,
} from "./mpesa-payment"
import {
  PaypalPayment,
  type PaypalCheckoutPhase,
  type PaypalPaymentProps,
} from "./paypal-payment"

type PaymentRecoveryProps = {
  orderId: string
  orderNumber: string | null
  totalAmount: number
  amountDueNow: number
  paymentMethod: string | null
  contactPhone: string | null
  pendingMpesaExpiresAt?: number | null
  pendingMpesaGatewayTxId?: string | null
  pendingMpesaReconciliationLocked?: boolean
  MpesaComponent?: React.ComponentType<MpesaPaymentProps>
  PaypalComponent?: React.ComponentType<PaypalPaymentProps>
}

function PaymentRetryForm({
  orderId,
  amountDueNow,
  paymentMethod,
  contactPhone,
  onMpesaSuccess,
  onTerminal,
  onError,
  onMpesaError,
  pendingMpesaGatewayTxId,
  pendingMpesaReconciliationLocked,
  onMpesaStatusChange,
  onPaypalStatusChange,
  onAttemptRefundRequired,
  MpesaComponent = MpesaPayment,
  PaypalComponent = PaypalPayment,
}: {
  orderId: string
  amountDueNow: number
  paymentMethod: string | null
  contactPhone: string | null
  onMpesaSuccess: (receiptNumber: string) => void
  onTerminal: (message: string) => void
  onError: (err: string) => void
  onMpesaError: (err: string) => void
  pendingMpesaGatewayTxId?: string | null
  pendingMpesaReconciliationLocked?: boolean
  onMpesaStatusChange: (status: MpesaCheckoutPhase) => void
  onPaypalStatusChange: (status: PaypalCheckoutPhase) => void
  onAttemptRefundRequired?: MpesaPaymentProps["onAttemptRefundRequired"]
  MpesaComponent?: React.ComponentType<MpesaPaymentProps>
  PaypalComponent?: React.ComponentType<PaypalPaymentProps>
}) {
  if (paymentMethod === "mpesa" && MPESA_ENABLED) {
    return (
      <MpesaComponent
        amount={amountDueNow}
        order_id={orderId}
        phone={contactPhone}
        initialCheckoutRequestId={pendingMpesaGatewayTxId ?? null}
        initialReconciliationLocked={Boolean(pendingMpesaReconciliationLocked)}
        onSuccess={onMpesaSuccess}
        onTerminal={onTerminal}
        onError={onMpesaError}
        onStatusChange={onMpesaStatusChange}
        onAttemptRefundRequired={onAttemptRefundRequired}
      />
    )
  }

  if (paymentMethod === "paypal" && PAYPAL_ENABLED) {
    return (
      <PaypalComponent
        order_id={orderId}
        onError={onError}
        onStatusChange={onPaypalStatusChange}
      />
    )
  }

  return (
    <div className='rounded-xl bg-destructive/15 text-destructive p-4 text-sm font-medium border border-destructive/20'>
      This payment method is currently unavailable. Please contact support or
      cancel the order.
    </div>
  )
}

function isRecoveryBusy({
  selectedMethod,
  mpesaStatus,
  paypalStatus,
  initialAttemptActive,
}: {
  selectedMethod: string | null
  mpesaStatus: MpesaCheckoutPhase
  paypalStatus: PaypalCheckoutPhase
  initialAttemptActive: boolean
}): boolean {
  const isMpesaBusy =
    (selectedMethod === "mpesa" &&
      (mpesaStatus === "sending" || mpesaStatus === "polling")) ||
    initialAttemptActive
  const isPaypalBusy =
    selectedMethod === "paypal" &&
    (paypalStatus === "creating" || paypalStatus === "redirecting")
  return isMpesaBusy || isPaypalBusy
}

function labelForPaymentMethod(method: string | null): string {
  if (method === "mpesa") return "M-Pesa"
  if (method === "paypal") return "PayPal"
  return "Unknown"
}

function PaymentMethodSwitchButtons({
  selectedMethod,
  disabled,
  onSwitchToMpesa,
  onSwitchToPaypal,
}: {
  selectedMethod: string | null
  disabled: boolean
  onSwitchToMpesa: () => void
  onSwitchToPaypal: () => void
}) {
  if (!MPESA_ENABLED && !PAYPAL_ENABLED) return null
  return (
    <div className='flex flex-wrap gap-2'>
      {MPESA_ENABLED && selectedMethod !== "mpesa" && (
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={disabled}
          onClick={onSwitchToMpesa}
        >
          Pay with M-Pesa instead
        </Button>
      )}
      {PAYPAL_ENABLED && selectedMethod !== "paypal" && (
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={disabled}
          onClick={onSwitchToPaypal}
        >
          Pay with PayPal instead
        </Button>
      )}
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
  pendingMpesaExpiresAt = null,
  pendingMpesaGatewayTxId = null,
  pendingMpesaReconciliationLocked = false,
  MpesaComponent = MpesaPayment,
  PaypalComponent = PaypalPayment,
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
  const [terminalMessage, setTerminalMessage] = useState("")
  const [showRetry, setShowRetry] = useState(false)
  const [selectedMethod, setSelectedMethod] = useState(paymentMethod)
  const [mpesaStatus, setMpesaStatus] = useState<MpesaCheckoutPhase>("idle")
  const [paypalStatus, setPaypalStatus] = useState<PaypalCheckoutPhase>("idle")
  const [isRefreshingAttempt, setIsRefreshingAttempt] = useState(false)
  const [initialAttemptActive, setInitialAttemptActive] = useState(() =>
    Boolean(
      pendingMpesaReconciliationLocked ||
      (pendingMpesaExpiresAt && pendingMpesaExpiresAt > Date.now()),
    ),
  )
  const [latchedGatewayTxId, setLatchedGatewayTxId] = useState<string | null>(
    () =>
      pendingMpesaReconciliationLocked ||
      (pendingMpesaExpiresAt && pendingMpesaExpiresAt > Date.now())
        ? pendingMpesaGatewayTxId
        : null,
  )

  const activeOrderIdRef = useRef(orderId)
  const activePaymentMethodRef = useRef(paymentMethod)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (activeOrderIdRef.current !== orderId) {
      activeOrderIdRef.current = orderId
      activePaymentMethodRef.current = paymentMethod
      setIsCancelling(false)
      setIsRefreshingAttempt(false)
      setTerminalMessage("")
      setShowRetry(false)
      setSelectedMethod(paymentMethod)
      setMpesaStatus("idle")
      setPaypalStatus("idle")
      setError(null)
      return
    }
    if (activePaymentMethodRef.current !== paymentMethod) {
      activePaymentMethodRef.current = paymentMethod
      setSelectedMethod(paymentMethod)
      setMpesaStatus("idle")
      setPaypalStatus("idle")
      setIsRefreshingAttempt(false)
    }
  }, [orderId, paymentMethod])

  const showRetryRef = useRef(showRetry)
  useEffect(() => {
    showRetryRef.current = showRetry
  }, [showRetry])

  useEffect(() => {
    setIsRefreshingAttempt(false)
    if (pendingMpesaReconciliationLocked) {
      setInitialAttemptActive(true)
      setLatchedGatewayTxId(pendingMpesaGatewayTxId ?? null)
      return
    }
    if (!pendingMpesaExpiresAt) {
      setInitialAttemptActive(false)
      setLatchedGatewayTxId(null)
      return
    }
    const remaining = pendingMpesaExpiresAt - Date.now()
    if (remaining <= 0) {
      setInitialAttemptActive(false)
      if (!showRetryRef.current) setLatchedGatewayTxId(null)
      return
    }
    setInitialAttemptActive(true)
    setLatchedGatewayTxId(pendingMpesaGatewayTxId ?? null)
    const timer = setTimeout(() => {
      setInitialAttemptActive(false)
      if (!showRetryRef.current) setLatchedGatewayTxId(null)
    }, remaining)
    return () => {
      clearTimeout(timer)
    }
  }, [
    orderId,
    pendingMpesaExpiresAt,
    pendingMpesaGatewayTxId,
    pendingMpesaReconciliationLocked,
  ])

  const handleMpesaStatusChange = useCallback((status: MpesaCheckoutPhase) => {
    setMpesaStatus(status)
    if (status === "failed" || status === "terminal" || status === "success") {
      setInitialAttemptActive(false)
      setLatchedGatewayTxId(null)
    }
  }, [])

  const handleAttemptRefundRequired = useCallback(() => {
    setIsRefreshingAttempt(true)
    try {
      router.refresh()
    } catch (refreshError) {
      setIsRefreshingAttempt(false)
      throw refreshError
    }
  }, [router])

  const handleCancel = useCallback(async () => {
    const targetOrderId = order.id
    setIsCancelling(true)
    setError(null)
    try {
      const res = await cancelOrder(targetOrderId)
      if (activeOrderIdRef.current !== targetOrderId) return
      if (res.success) {
        router.refresh()
      } else {
        setError(res.error)
      }
    } catch (err) {
      if (activeOrderIdRef.current !== targetOrderId) return
      console.error("Cancel order error:", err)
      setError("An unexpected error occurred while cancelling.")
    } finally {
      if (activeOrderIdRef.current === targetOrderId) {
        setIsCancelling(false)
      }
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

  const handlePaymentError = useCallback((err: string) => {
    setError(err)
    setShowRetry(false)
  }, [])

  const handleMpesaError = useCallback(
    (err: string) => {
      setInitialAttemptActive(false)
      setLatchedGatewayTxId(null)
      setMpesaStatus("failed")
      handlePaymentError(err)
    },
    [handlePaymentError],
  )

  const handleShowRetryTrue = useCallback(() => {
    setShowRetry(true)
  }, [])

  const handleSwitchToMpesa = useCallback(() => {
    setSelectedMethod("mpesa")
    setMpesaStatus("idle")
    setPaypalStatus("idle")
    setLatchedGatewayTxId(null)
    setError(null)
  }, [])

  const handleSwitchToPaypal = useCallback(() => {
    setSelectedMethod("paypal")
    setMpesaStatus("idle")
    setPaypalStatus("idle")
    setLatchedGatewayTxId(null)
    setError(null)
  }, [])

  const handleCancelClick = useCallback(() => {
    void handleCancel()
  }, [handleCancel])

  const isBusy =
    isRefreshingAttempt ||
    pendingMpesaReconciliationLocked ||
    isRecoveryBusy({
      selectedMethod,
      mpesaStatus,
      paypalStatus,
      initialAttemptActive,
    })

  const handleShowRetryFalse = useCallback(() => {
    if (isBusy) return
    setShowRetry(false)
    setMpesaStatus("idle")
    setPaypalStatus("idle")
    setLatchedGatewayTxId(null)
  }, [isBusy])

  if (terminalMessage) return <p role='alert'>{terminalMessage}</p>

  const formattedTotal = formatPrice(order.total_amount)
  const formattedDeposit = formatPrice(order.amount_due_now)

  const paymentMethodLabel = labelForPaymentMethod(selectedMethod)

  return (
    <div className='rounded-3xl border border-warning/30 bg-card p-6 shadow-md transition-all duration-300 animate-fadeIn flex flex-col gap-6'>
      <div className='flex items-start gap-4'>
        <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-warning/10 text-warning animate-pulse'>
          <IconAlertTriangle className='size-6' />
        </div>
        <div className='flex-1'>
          <h3 className='text-lg font-bold tracking-tight text-foreground'>
            Incomplete Payment Detected
          </h3>
          <p className='text-sm text-muted-foreground mt-1 leading-relaxed'>
            You have a pending order that is currently holding stock. To
            continue shopping, please complete your secure deposit payment or
            cancel the order.
          </p>
        </div>
      </div>

      <div className='grid grid-cols-2 gap-4 rounded-2xl bg-muted/30 p-4 border border-border/10 text-sm'>
        <div>
          <span className='text-muted-foreground block text-xs font-semibold uppercase tracking-wider'>
            Order Number
          </span>
          <span className='font-bold text-foreground mt-0.5 block'>
            {order.order_number ?? "N/A"}
          </span>
        </div>
        <div>
          <span className='text-muted-foreground block text-xs font-semibold uppercase tracking-wider'>
            Selected Method
          </span>
          <span className='font-bold text-foreground mt-0.5 block'>
            {paymentMethodLabel}
          </span>
        </div>
        <div>
          <span className='text-muted-foreground block text-xs font-semibold uppercase tracking-wider'>
            Deposit Amount Due
          </span>
          <span className='font-bold text-primary font-mono text-base mt-0.5 block'>
            {formattedDeposit}
          </span>
        </div>
        <div>
          <span className='text-muted-foreground block text-xs font-semibold uppercase tracking-wider'>
            Order Total
          </span>
          <span className='font-semibold text-foreground font-mono mt-0.5 block'>
            {formattedTotal}
          </span>
        </div>
      </div>

      {error && (
        <div className='rounded-xl bg-destructive/15 text-destructive p-4 text-sm font-medium border border-destructive/20 flex items-center gap-2'>
          <IconX className='size-5 shrink-0' />
          <span>{error}</span>
        </div>
      )}

      {showRetry ? (
        <div className='border-t border-border/30 pt-6 animate-fadeIn flex flex-col gap-4'>
          <div className='flex justify-between items-center mb-2'>
            <h4 className='text-sm font-bold text-foreground flex items-center gap-1.5'>
              <IconCreditCard className='size-4 text-primary' />
              Complete Payment via {paymentMethodLabel}
            </h4>
            <Button
              variant='ghost'
              size='sm'
              className='text-muted-foreground hover:text-foreground'
              onClick={handleShowRetryFalse}
              disabled={isBusy}
            >
              Back
            </Button>
          </div>

          <PaymentRetryForm
            orderId={orderId}
            amountDueNow={amountDueNow}
            paymentMethod={selectedMethod}
            contactPhone={contactPhone}
            pendingMpesaGatewayTxId={latchedGatewayTxId}
            pendingMpesaReconciliationLocked={pendingMpesaReconciliationLocked}
            onMpesaSuccess={handleMpesaSuccess}
            onTerminal={setTerminalMessage}
            onError={handlePaymentError}
            onMpesaError={handleMpesaError}
            onMpesaStatusChange={handleMpesaStatusChange}
            onPaypalStatusChange={setPaypalStatus}
            onAttemptRefundRequired={handleAttemptRefundRequired}
            MpesaComponent={MpesaComponent}
            PaypalComponent={PaypalComponent}
          />

          <PaymentMethodSwitchButtons
            selectedMethod={selectedMethod}
            disabled={isBusy}
            onSwitchToMpesa={handleSwitchToMpesa}
            onSwitchToPaypal={handleSwitchToPaypal}
          />
        </div>
      ) : (
        <div className='flex flex-wrap gap-3 pt-2 border-t border-border/10'>
          <Button
            variant='default'
            size='lg'
            className='flex-1 gap-2 rounded-2xl h-11 text-sm font-semibold'
            onClick={handleShowRetryTrue}
            disabled={isCancelling}
          >
            <IconRefresh className='size-4' />
            Retry Payment
          </Button>

          <Button
            variant='outline'
            size='lg'
            loading={isCancelling}
            className='flex-1 gap-2 rounded-2xl h-11 text-sm font-semibold hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30'
            onClick={handleCancelClick}
            disabled={isCancelling}
          >
            <IconX className='size-4' />
            {isCancelling ? "Cancelling..." : "Cancel Order"}
          </Button>
        </div>
      )}
    </div>
  )
}
