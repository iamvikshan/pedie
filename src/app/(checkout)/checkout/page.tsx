import {
  getActiveOrder,
  getCheckoutPrefillData,
  getOrCreateActiveOrder,
} from "@data/orders"
import { MPESA_ENABLED } from "@/config"
import { getUser } from "@lib/auth"
import { getSessionId } from "@lib/session"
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

  if (!activeOrder || activeOrder.items.length === 0) {
    redirect("/")
  }

  const { order, totals, items, latestAttempt } = activeOrder

  const owns =
    (user != null && order.user_id === user.id) ||
    (sessionId != null && order.sid === sessionId)
  if (!owns) {
    redirect("/")
  }

  if (order.status === "bag" && (!totals.subtotal || totals.subtotal === 0)) {
    redirect("/")
  }

  return { order, totals, items, prefillData, latestAttempt }
}

const MPESA_LOCK_WINDOW_MS = 2 * 60 * 1000

function getPendingMpesaRecovery(
  latestAttempt: Awaited<
    ReturnType<typeof resolveAndVerifyOrder>
  >["latestAttempt"],
): { expiresAt: number | null; gatewayTxId: string | null } {
  if (
    !MPESA_ENABLED ||
    latestAttempt?.method !== "mpesa" ||
    (latestAttempt.status !== "pending_gateway" &&
      latestAttempt.status !== "initiated")
  ) {
    return { expiresAt: null, gatewayTxId: null }
  }
  const deadline = Date.parse(latestAttempt.updated_at) + MPESA_LOCK_WINDOW_MS
  if (!Number.isFinite(deadline) || deadline <= Date.now()) {
    return { expiresAt: null, gatewayTxId: null }
  }
  return { expiresAt: deadline, gatewayTxId: latestAttempt.gateway_tx_id }
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string | string[] }>
}) {
  const user = await getUser()
  const sessionId = await getSessionId()
  const { orderId } = await searchParams

  const { order, totals, items, prefillData, latestAttempt } =
    await resolveAndVerifyOrder(orderId, user, sessionId)

  const status = order.status
  const pendingMpesa = getPendingMpesaRecovery(latestAttempt)

  return (
    <div className='mx-auto max-w-5xl'>
      <div className='grid grid-cols-1 gap-10 lg:grid-cols-12'>
        {/* Checkout Flow Column */}
        <div className='lg:col-span-8 space-y-6'>
          {status === "payment_due" &&
          latestAttempt &&
          (Boolean(latestAttempt.gateway_tx_id) ||
            latestAttempt.status === "failed") ? (
            <PaymentRecovery
              orderId={order.id}
              orderNumber={order.order_number}
              totalAmount={order.total_amount}
              amountDueNow={order.amount_due_now}
              paymentMethod={latestAttempt.method}
              contactPhone={order.contact_phone}
              pendingMpesaExpiresAt={pendingMpesa.expiresAt}
              pendingMpesaGatewayTxId={pendingMpesa.gatewayTxId}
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
