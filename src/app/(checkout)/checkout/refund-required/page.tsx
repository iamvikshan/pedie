import { SITE_DOMAIN } from "@/config"
import { getOrderById } from "@data/orders"
import { formatPrice } from "@/lib/format"
import { getUser } from "@lib/auth"
import { getSessionId } from "@lib/session"
import { publicOrdersRowSchema } from "@schemas/supazod"

const orderIdParamSchema = publicOrdersRowSchema.pick({ id: true })

type RefundOrderDetails = {
  reference: string
  methodLabel: string | null
  gatewayRef: string | null
  amountLabel: string
}

function formatMethodLabel(method: string | null): string | null {
  if (method === "mpesa") return "M-Pesa"
  if (method === "paypal") return "PayPal"
  return null
}

function formatRefundAmountLabel(order: {
  collected_amount?: number | null
  collected_currency?: string | null
  gateway_amount: number | null
  gateway_currency: string | null
}): string {
  if (order.collected_amount != null && order.collected_currency) {
    const primary =
      order.collected_currency === "KES"
        ? formatPrice(order.collected_amount)
        : `${order.collected_amount} ${order.collected_currency}`
    const gatewaySuffix =
      order.gateway_amount != null &&
      order.gateway_currency &&
      order.gateway_currency !== order.collected_currency
        ? ` (${order.gateway_amount} ${order.gateway_currency})`
        : ""
    return `${primary}${gatewaySuffix}`
  }
  if (order.gateway_amount != null && order.gateway_currency) {
    return `${order.gateway_amount} ${order.gateway_currency}`
  }
  return "Awaiting verification"
}

async function loadOwnedRefundOrder(
  rawOrderId: string | string[] | undefined,
): Promise<RefundOrderDetails | null> {
  const orderId = Array.isArray(rawOrderId) ? rawOrderId[0] : rawOrderId
  if (!orderId || !orderIdParamSchema.safeParse({ id: orderId }).success) {
    return null
  }
  const [user, sessionId, order] = await Promise.all([
    getUser(),
    getSessionId(),
    getOrderById(orderId),
  ])
  if (order?.status !== "paid_refund_required") return null
  const owns =
    (user != null && order.user_id === user.id) ||
    (sessionId != null && order.sid === sessionId)
  if (!owns) return null

  return {
    reference: order.order_number ?? order.id,
    methodLabel: formatMethodLabel(order.payment_method),
    gatewayRef: order.gateway_transaction_id,
    amountLabel: formatRefundAmountLabel(order),
  }
}

export default async function RefundRequiredPage({
  searchParams,
}: {
  searchParams?: Promise<{ orderId?: string | string[] }>
} = {}) {
  const supportEmail = `refund-support@${SITE_DOMAIN}`
  const resolvedParams = searchParams ? await searchParams : undefined
  const orderDetails = await loadOwnedRefundOrder(resolvedParams?.orderId)

  return (
    <main className='mx-auto max-w-xl space-y-6 px-6 py-16'>
      <div className='space-y-2'>
        <h1 className='text-2xl font-bold'>
          Payment received · refund required
        </h1>
        <p className='text-muted-foreground'>
          Your payment was received but could not be applied to the order.
          Please do not pay again. Our team will review the payment for a
          refund.
        </p>
      </div>

      {orderDetails && (
        <dl className='grid grid-cols-1 gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4 text-sm sm:grid-cols-2'>
          <div>
            <dt className='text-xs font-semibold uppercase tracking-wider text-muted-foreground'>
              Order Reference
            </dt>
            <dd className='mt-0.5 font-mono font-semibold text-foreground'>
              {orderDetails.reference}
            </dd>
          </div>
          <div>
            <dt className='text-xs font-semibold uppercase tracking-wider text-muted-foreground'>
              Amount Paid
            </dt>
            <dd className='mt-0.5 font-mono font-semibold text-foreground'>
              {orderDetails.amountLabel}
            </dd>
          </div>
          {orderDetails.methodLabel && (
            <div>
              <dt className='text-xs font-semibold uppercase tracking-wider text-muted-foreground'>
                Payment Method
              </dt>
              <dd className='mt-0.5 font-semibold text-foreground'>
                {orderDetails.methodLabel}
              </dd>
            </div>
          )}
          {orderDetails.gatewayRef && (
            <div>
              <dt className='text-xs font-semibold uppercase tracking-wider text-muted-foreground'>
                Payment Reference
              </dt>
              <dd className='mt-0.5 font-mono text-foreground break-all'>
                {orderDetails.gatewayRef}
              </dd>
            </div>
          )}
        </dl>
      )}

      <p className='text-sm text-muted-foreground'>
        Need help or want to share your payment details? Email{" "}
        <a
          href={`mailto:${supportEmail}`}
          className='font-medium text-foreground underline'
        >
          {supportEmail}
        </a>{" "}
        with the reference details above.
      </p>
    </main>
  )
}
