import {
  getActiveOrder,
  getCheckoutPrefillData,
  getOrCreateActiveOrder,
} from "@data/orders"
import { getUser } from "@lib/auth"
import { getSessionId } from "@lib/session"
import { redirect } from "next/navigation"
import { CheckoutFlow } from "./_components/checkout-flow"
import { OrderSummary } from "./_components/order-summary"
import { PaymentRecovery } from "./_components/payment-recovery"
import { CheckoutTrust } from "./_components/checkout-trust"

async function resolveAndVerifyOrder(
  orderIdParam: string | string[] | undefined,
  user: { id: string } | null,
  sessionId: string | null,
) {
  const targetOrderId = Array.isArray(orderIdParam)
    ? orderIdParam[0]
    : orderIdParam
  let resolvedOrderId = targetOrderId

  if (!resolvedOrderId) {
    const rpcResult = await getOrCreateActiveOrder(
      user?.id,
      sessionId ?? undefined,
    )
    if (!rpcResult) redirect("/")
    resolvedOrderId = rpcResult.order_id
  }

  const [activeOrder, prefillData] = await Promise.all([
    getActiveOrder(resolvedOrderId),
    user ? getCheckoutPrefillData(user.id) : null,
  ])

  if (!activeOrder || activeOrder.items.length === 0) {
    redirect("/")
  }

  const { order, totals, items } = activeOrder

  const owns =
    (user != null && order.user_id === user.id) ||
    (sessionId != null && order.sid === sessionId)
  if (!owns) {
    redirect("/")
  }

  // Only an empty BAG is worth bouncing home. A payment_due order (mid-payment
  // or a resumed one) must render the payment step even if its live subtotal
  // reads oddly — never redirect it home (that manifested as an "emptied bag").
  if (order.status === "bag" && (!totals.subtotal || totals.subtotal === 0)) {
    redirect("/")
  }

  return { order, totals, items, prefillData }
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string | string[] }>
}) {
  const user = await getUser()
  const sessionId = await getSessionId()
  const { orderId } = await searchParams

  const { order, totals, items, prefillData } = await resolveAndVerifyOrder(
    orderId,
    user,
    sessionId,
  )

  const status = order.status

  return (
    <div className='mx-auto max-w-5xl'>
      <div className='grid grid-cols-1 gap-10 lg:grid-cols-12'>
        {/* Checkout Flow Column */}
        <div className='lg:col-span-8 space-y-6'>
          {/* Recovery banner is for a genuinely INCOMPLETE payment — one that
              was initiated (gateway_transaction_id set) but never finished, so
              a returning shopper can resume or cancel. It must NOT show on a
              fresh order that merely reached the payment step, which is why we
              gate on gateway_transaction_id rather than status alone. */}
          {status === "payment_due" && order.gateway_transaction_id && (
            <PaymentRecovery
              orderId={order.id}
              orderNumber={order.order_number}
              totalAmount={order.total_amount}
              amountDueNow={order.amount_due_now}
              paymentMethod={order.payment_method}
              contactPhone={order.contact_phone}
            />
          )}

          <CheckoutFlow
            order={order}
            prefillData={prefillData}
            amountDueNow={totals.amount_due_now ?? 0}
            isAuthenticated={Boolean(user)}
          />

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
