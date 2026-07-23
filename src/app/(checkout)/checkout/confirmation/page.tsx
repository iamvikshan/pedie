import { getUser } from "@lib/auth"
import { formatPrice } from "@/lib/format"
import { Button } from "@components/ui/button"
import {
  getConfirmedOrder,
  getOrderSeoJsonLd,
  type OrderReceipt,
} from "@data/orders"
import { getSeoHtml } from "@lib/seo/structuredData"
import { redirect } from "next/navigation"
import {
  TbArrowRight,
  TbCheck,
  TbCreditCard,
  TbReceipt,
  TbTruck,
  TbUser,
} from "react-icons/tb"
import { GuestAccountAccess } from "./_components/guest-account-access"

type ConfirmationPageProps = {
  searchParams: Promise<{
    orderId?: string
  }>
}

function getAddressDetails(shipping: OrderReceipt["shipping_address"]) {
  if (!shipping) {
    return {
      streetAddress: "N/A",
      cityTown: "N/A",
      recipientName: "N/A",
      recipientPhone: "N/A",
    }
  }

  const streetAddress = [
    shipping.road_or_street,
    shipping.estate_or_suburb,
    shipping.building_name,
    shipping.landmark ? `Near ${shipping.landmark}` : null,
  ]
    .filter(Boolean)
    .join(", ")

  const cityTown = `${shipping.city_or_town ?? ""}, ${shipping.county ?? ""}`
  const recipientName =
    shipping.recipientName ?? shipping.recipient_name ?? "N/A"
  const recipientPhone =
    shipping.recipientPhone ?? shipping.recipient_phone ?? "N/A"

  return { streetAddress, cityTown, recipientName, recipientPhone }
}

export default async function ConfirmationPage({
  searchParams,
}: ConfirmationPageProps) {
  const resolvedSearchParams = await searchParams
  const orderId = resolvedSearchParams.orderId

  if (!orderId) {
    redirect("/")
  }

  const [order, user] = await Promise.all([
    getConfirmedOrder(orderId),
    getUser(),
  ])

  if (!order) {
    // Elegant fallback if order is not yet updated or not found
    return (
      <div className='mx-auto max-w-xl text-center py-16 px-6 space-y-6'>
        <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-error/10 text-error'>
          <TbReceipt className='h-7 w-7' />
        </div>
        <div className='space-y-2'>
          <h2 className='text-2xl font-bold tracking-tight text-ink'>
            Receipt Not Found
          </h2>
          <p className='text-sm text-ink-muted leading-relaxed'>
            We couldn't retrieve the confirmation details for this order. It
            might be processing or is currently private. If you received a
            payment confirmation, your order is secure!
          </p>
        </div>
        <Button href='/' className='h-11 rounded-2xl text-sm font-semibold'>
          Return to Shop
        </Button>
      </div>
    )
  }

  // Schema.org Order JSON-LD retrieved from DB View
  const jsonLd = await getOrderSeoJsonLd(orderId)

  const { streetAddress, cityTown, recipientName, recipientPhone } =
    getAddressDetails(order.shipping_address)
  const isProcessing = order.status === "processing"
  const paymentStatusText = isProcessing
    ? "Payment Cleared"
    : "Awaiting Clearing"
  const selectedMethod =
    order.payment_method === "mpesa"
      ? "M-Pesa STK Push"
      : order.payment_method === "paypal"
        ? "PayPal Express"
        : "Not recorded"

  const seoHtml = getSeoHtml(jsonLd)

  return (
    <div className='mx-auto max-w-4xl px-4 py-8 md:py-12 animate-fadeIn space-y-10'>
      {/* Schema.org Injection */}
      {seoHtml && (
        <script type='application/ld+json' dangerouslySetInnerHTML={seoHtml} />
      )}

      {/* Hero Success Banner */}
      <div className='text-center space-y-4 max-w-2xl mx-auto'>
        <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success'>
          <TbCheck className='h-8 w-8' />
        </div>
        <div className='space-y-1'>
          <p className='text-xs font-bold text-success uppercase tracking-wider'>
            Payment Verified
          </p>
          <h1 className='text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
            Thank you for your order!
          </h1>
          <p className='text-sm text-ink-muted leading-relaxed'>
            We've received your deposit payment and are preparing your order. A
            confirmation receipt has been sent to{" "}
            <strong className='text-ink'>{order.customer.email}</strong>.
          </p>
        </div>
      </div>

      <div className='grid grid-cols-1 gap-8 md:grid-cols-12 items-start'>
        {/* Left Column: Order Summary & Items */}
        <div className='md:col-span-7 space-y-6'>
          {/* Order Info & Receipt Items */}
          <div className='rounded-3xl border border-border/50 bg-surface p-6 shadow-sm space-y-6'>
            <div className='flex items-center justify-between border-b border-border/20 pb-4'>
              <h2 className='text-base font-bold text-ink flex items-center gap-2'>
                <TbReceipt className='h-5 w-5 text-primary' />
                Receipt Details
              </h2>
              <span className='text-xs font-medium text-ink-muted bg-surface-variant/40 px-3 py-1 rounded-full border border-border/10'>
                Order #{order.order_number ?? "N/A"}
              </span>
            </div>

            {/* Items List */}
            <div className='space-y-4 divide-y divide-border/10'>
              {order.items.map((item, idx) => (
                <div
                  key={item.id}
                  className={`flex justify-between items-start gap-4 ${idx > 0 ? "pt-4" : ""}`}
                >
                  <div className='space-y-0.5'>
                    <h4 className='text-sm font-bold text-ink leading-snug'>
                      {item.product_name}
                    </h4>
                    {item.sku && (
                      <p className='text-xs text-ink-muted font-medium'>
                        SKU: {item.sku}
                      </p>
                    )}
                    <p className='text-xs text-ink-muted font-semibold mt-1'>
                      {formatPrice(item.unit_price)} × {item.order_quantity}
                    </p>
                  </div>
                  <span className='text-sm font-bold text-ink shrink-0'>
                    {formatPrice(item.total_price ?? 0)}
                  </span>
                </div>
              ))}
            </div>

            {/* Totals Block */}
            <div className='border-t border-border/20 pt-4 space-y-2 text-sm'>
              <div className='flex justify-between text-ink-muted'>
                <span>Subtotal</span>
                <span className='font-medium text-ink'>
                  {formatPrice(order.subtotal)}
                </span>
              </div>
              <div className='flex justify-between text-ink-muted'>
                <span>Shipping</span>
                <span className='font-medium text-ink'>
                  {formatPrice(order.shipping_cost)}
                </span>
              </div>
              {order.discount_value > 0 && (
                <div className='flex justify-between text-success'>
                  <span>Discount ({order.discount_code})</span>
                  <span className='font-bold'>
                    -{formatPrice(order.discount_value)}
                  </span>
                </div>
              )}
              <div className='flex justify-between border-t border-border/10 pt-3 text-base font-extrabold text-ink'>
                <span>Total Due / Paid</span>
                <span className='text-primary'>
                  {formatPrice(order.total_due)}
                </span>
              </div>
            </div>
          </div>

          {/* Delivery & Payment Metadata */}
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
            {/* Shipping Card */}
            <div className='rounded-2xl border border-border/40 bg-surface p-5 space-y-3 shadow-sm'>
              <h3 className='text-sm font-bold text-ink flex items-center gap-1.5'>
                <TbTruck className='h-4 w-4 text-primary' />
                Delivery Information
              </h3>
              <div className='text-xs text-ink-muted space-y-1 font-medium'>
                <p className='font-bold text-ink mb-1'>{recipientName}</p>
                <p>{streetAddress}</p>
                <p>{cityTown}</p>
                <p className='pt-1 text-ink-muted/80'>
                  Phone: {recipientPhone}
                </p>
              </div>
            </div>

            {/* Payment Method Card */}
            <div className='rounded-2xl border border-border/40 bg-surface p-5 space-y-3 shadow-sm'>
              <h3 className='text-sm font-bold text-ink flex items-center gap-1.5'>
                <TbCreditCard className='h-4 w-4 text-primary' />
                Payment Method
              </h3>
              <div className='text-xs text-ink-muted space-y-1 font-medium'>
                <p className='font-bold text-ink mb-1 uppercase tracking-wider'>
                  {paymentStatusText}
                </p>
                <p className='flex items-center gap-1 text-ink font-semibold'>
                  Selected: {selectedMethod}
                </p>
                <p className='pt-1 text-ink-muted/80'>
                  Status:{" "}
                  <strong className='text-success capitalize'>
                    {order.status}
                  </strong>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Account Creation / History Links */}
        <div className='md:col-span-5 space-y-6'>
          {!order.customer.id ? (
            <GuestAccountAccess
              orderId={order.id}
              email={order.customer.email ?? ""}
              isAuthenticated={Boolean(user)}
            />
          ) : (
            /* Member Link Block */
            <div className='rounded-3xl border border-border/50 bg-surface p-6 shadow-sm text-center space-y-4'>
              <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary'>
                <TbUser className='h-6 w-6' />
              </div>
              <div className='space-y-1'>
                <h4 className='text-base font-bold text-ink'>
                  Registered Account
                </h4>
                <p className='text-sm text-ink-muted max-w-xs mx-auto leading-relaxed'>
                  Your order is tied to your profile. You can view progress,
                  track shipments, and manage your account anytime in your
                  history ledger.
                </p>
              </div>
              <Button
                href='/account'
                className='w-full h-11 rounded-2xl text-sm font-semibold mt-2'
                trailingIcon={<TbArrowRight className='h-4 w-4' />}
              >
                View Order History
              </Button>
            </div>
          )}

          {/* Customer Support Notice */}
          <div className='rounded-2xl bg-surface-variant/30 border border-border/10 p-5 text-xs text-ink-muted leading-relaxed space-y-1.5'>
            <h5 className='font-bold text-ink'>Need Assistance?</h5>
            <p>
              If you have any questions about this purchase or shipment tracking
              details, our support channels are open 24/7.
            </p>
            <p className='pt-1'>
              Email:{" "}
              <span className='text-primary font-semibold'>
                support@pedie.tech
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
