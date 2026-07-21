import {
  getActiveOrder,
  getCheckoutPrefillData,
  getOrCreateActiveOrder,
} from "@data/orders"
import { getUser } from "@lib/auth"
import { getSessionId } from "@lib/session"
import { redirect } from "next/navigation"
import { CheckoutAccordion } from "./_components/checkout-accordion"
import { OrderSummary } from "./_components/order-summary"
import { PaymentRecovery } from "./_components/payment-recovery"

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string | string[] }>
}) {
  const user = await getUser()
  const sessionId = await getSessionId()
  const { orderId } = await searchParams
  const targetOrderId = Array.isArray(orderId) ? orderId[0] : orderId

  // A specific bag was chosen for checkout (?orderId=); otherwise fall back to
  // the shopper's standard bag.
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

  // Redirect if no order or cart items exist
  if (!activeOrder || activeOrder.items.length === 0) {
    redirect("/")
  }

  const { order, totals, items } = activeOrder

  // Ownership guard: a URL-supplied orderId must belong to this shopper.
  const owns =
    (user != null && order.user_id === user.id) ||
    (sessionId != null && order.sid === sessionId)
  if (!owns) {
    redirect("/")
  }

  const status = order.status

  // If subtotal is invalid or 0, redirect
  if (!totals.subtotal || totals.subtotal === 0) {
    redirect("/")
  }

  return (
    <div className='mx-auto max-w-5xl'>
      <div className='grid grid-cols-1 gap-10 lg:grid-cols-12'>
        {/* Accordion Flow Column */}
        <div className='lg:col-span-8 space-y-6'>
          {status === "payment_due" && (
            <PaymentRecovery
              orderId={order.id}
              orderNumber={order.order_number}
              totalAmount={order.total_amount}
              amountDueNow={order.amount_due_now}
              paymentMethod={order.payment_method}
              contactPhone={order.contact_phone}
            />
          )}

          <CheckoutAccordion
            order={order}
            prefillData={prefillData}
            itemsCount={items.length}
            isAuthenticated={Boolean(user)}
          />
        </div>

        {/* Sticky Summary Column */}
        <div className='lg:col-span-4 lg:sticky lg:top-28 h-fit'>
          <OrderSummary order={order} items={items} totals={totals} />
        </div>
      </div>
    </div>
  )
}
