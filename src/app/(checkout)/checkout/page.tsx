import {
  getActiveOrder,
  getCheckoutPrefillData,
  getOrCreateActiveOrder,
} from "@data/orders"
import { MPESA_ENABLED } from "@/config"
import { getUser } from "@lib/auth"
import { getSessionId } from "@lib/session"
import { Alert } from "@components/ui/alert"
import Link from "next/link"
import { redirect } from "next/navigation"
import { CheckoutFlow } from "./_components/checkout-flow"
import { OrderSummary } from "./_components/order-summary"
import { PaymentRecovery } from "./_components/payment-recovery"
import { CheckoutTrust } from "./_components/checkout-trust"

async function resolveOrderId(
  orderIdParam: string | string[] | undefined,
  userId: string | undefined,
  sessionId: string | null,
): Promise<string> {
  const targetOrderId = Array.isArray(orderIdParam)
    ? orderIdParam[0]
    : orderIdParam
  if (targetOrderId) return targetOrderId

  const rpcResult = await getOrCreateActiveOrder(userId, sessionId ?? undefined)
  if (!rpcResult) redirect("/")
  return rpcResult.order_id
}

async function resolveAndVerifyOrder(
  orderIdParam: string | string[] | undefined,
  user: { id: string } | null,
  sessionId: string | null,
) {
  const resolvedOrderId = await resolveOrderId(
    orderIdParam,
    user?.id,
    sessionId,
  )

  const [activeOrder, prefillData] = await Promise.all([
    getActiveOrder(resolvedOrderId, sessionId ?? undefined),
    user ? getCheckoutPrefillData(user.id) : null,
  ])

  if (!activeOrder) {
    redirect("/")
  }

  const { order, totals, items, latestAttempt, paymentSummaryUnavailable } =
    activeOrder

  const owns =
    (user != null && order.user_id === user.id) ||
    (sessionId != null && order.sid === sessionId)
  if (!owns) {
    redirect("/")
  }

  if (order.status === "paid_refund_required") {
    redirect(
      `/checkout/refund-required?orderId=${encodeURIComponent(order.id)}`,
    )
  }

  if (items.length === 0) {
    redirect("/")
  }

  if (order.status === "bag" && (!totals.subtotal || totals.subtotal === 0)) {
    redirect("/")
  }

  return {
    order,
    totals,
    items,
    prefillData,
    latestAttempt,
    paymentSummaryUnavailable,
  }
}

const MPESA_LOCK_WINDOW_MS = 2 * 60 * 1000

export function getPendingMpesaRecovery(
  latestAttempt: Awaited<
    ReturnType<typeof resolveAndVerifyOrder>
  >["latestAttempt"],
  now = Date.now(),
): {
  expiresAt: number | null
  gatewayTxId: string | null
  reconciliationLocked: boolean
} {
  if (
    !MPESA_ENABLED ||
    latestAttempt?.method !== "mpesa" ||
    (latestAttempt.status !== "pending_gateway" &&
      latestAttempt.status !== "initiated")
  ) {
    return { expiresAt: null, gatewayTxId: null, reconciliationLocked: false }
  }
  if (latestAttempt.reconciliationRequired) {
    return {
      expiresAt: now + MPESA_LOCK_WINDOW_MS,
      gatewayTxId:
        latestAttempt.gateway_tx_id ??
        latestAttempt.reconciliationCheckoutRequestId ??
        null,
      reconciliationLocked: true,
    }
  }
  const deadline = Date.parse(latestAttempt.updated_at) + MPESA_LOCK_WINDOW_MS
  if (!Number.isFinite(deadline) || deadline <= now) {
    return { expiresAt: null, gatewayTxId: null, reconciliationLocked: false }
  }
  return {
    expiresAt: deadline,
    gatewayTxId: latestAttempt.gateway_tx_id,
    reconciliationLocked: false,
  }
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string | string[] }>
}) {
  const user = await getUser()
  const sessionId = await getSessionId()
  const { orderId } = await searchParams

  const {
    order,
    totals,
    items,
    prefillData,
    latestAttempt,
    paymentSummaryUnavailable,
  } = await resolveAndVerifyOrder(orderId, user, sessionId)

  const status = order.status
  const pendingMpesa = getPendingMpesaRecovery(latestAttempt)

  return (
    <div className='mx-auto max-w-5xl'>
      <div className='grid grid-cols-1 gap-10 lg:grid-cols-12'>
        {/* Checkout Flow Column */}
        <div className='lg:col-span-8 space-y-6'>
          {status === "payment_due" && paymentSummaryUnavailable ? (
            <Alert variant='error'>
              <div className='space-y-2'>
                <p className='font-semibold'>
                  We couldn&apos;t load your payment status right now.
                </p>
                <p className='text-sm'>
                  Please{" "}
                  <Link
                    href={`/checkout?orderId=${encodeURIComponent(order.id)}`}
                    className='underline font-medium'
                  >
                    refresh checkout
                  </Link>{" "}
                  before continuing so we don&apos;t duplicate a payment.
                </p>
              </div>
            </Alert>
          ) : status === "payment_due" &&
            latestAttempt &&
            (pendingMpesa.reconciliationLocked ||
              pendingMpesa.expiresAt !== null ||
              Boolean(latestAttempt.gateway_tx_id) ||
              latestAttempt.status === "failed") ? (
            <PaymentRecovery
              key={order.id}
              orderId={order.id}
              orderNumber={order.order_number}
              totalAmount={order.total_amount}
              amountDueNow={order.amount_due_now}
              paymentMethod={latestAttempt.method}
              contactPhone={order.contact_phone}
              pendingMpesaExpiresAt={pendingMpesa.expiresAt}
              pendingMpesaGatewayTxId={pendingMpesa.gatewayTxId}
              pendingMpesaReconciliationLocked={
                pendingMpesa.reconciliationLocked
              }
            />
          ) : status === "bag" || status === "payment_due" ? (
            <CheckoutFlow
              order={order}
              prefillData={prefillData}
              amountDueNow={totals.amount_due_now ?? 0}
              isAuthenticated={Boolean(user)}
            />
          ) : (
            <p>This order is no longer payable.</p>
          )}

          {/* Trust strip lives at the FOOTER of the checkout column so it
              reassures without obstructing the form or the order summary. */}
          <CheckoutTrust />
        </div>

        {/* Sticky Summary Column */}
        <div className='lg:col-span-4 lg:sticky lg:top-28 h-fit space-y-4'>
          <OrderSummary order={order} items={items} totals={totals} />
        </div>
      </div>
    </div>
  )
}
