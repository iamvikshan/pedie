import { getUser } from "@lib/auth"
import { formatPrice } from "@/lib/format"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { getConfirmedOrder, getOrderSeoJsonLd } from "@data/orders"
import { getSeoHtml } from "@lib/seo/structuredData"
import { redirect } from "next/navigation"
import {
  IconArrowRight,
  IconCheck,
  IconCreditCard,
  IconReceipt,
  IconTruck,
  IconUser,
} from "@tabler/icons-react"
import { GuestAccountAccess } from "./_components/guest-account-access"
import { ResendReceiptButton } from "./_components/resend-receipt-button"
import type {
  publicVwOrderItemsRowSchema,
  publicVwOrderReceiptsRowSchema,
} from "@schemas/supazod"
import type { z } from "@schemas/supazod"
import { Badge } from "@components/ui/badge"

type ConfirmationPageProps = {
  searchParams: Promise<{
    orderId?: string
  }>
}

type OrderItemRow = z.infer<typeof publicVwOrderItemsRowSchema>
type OrderReceiptRow = z.infer<typeof publicVwOrderReceiptsRowSchema>

function getAddressDetails(shipping: unknown) {
  if (!shipping || typeof shipping !== "object") {
    return {
      streetAddress: "N/A",
      cityTown: "N/A",
      recipientName: "N/A",
      recipientPhone: "N/A",
    }
  }

  const s = shipping as Record<string, string | null | undefined>
  const streetAddress = [
    s.road_or_street,
    s.estate_or_suburb,
    s.building_name,
    s.landmark ? `Near ${s.landmark}` : null,
  ]
    .filter(Boolean)
    .join(", ")

  const cityTown = `${s.city_or_town ?? ""}, ${s.county ?? ""}`
  const recipientName = s.recipientName ?? s.recipient_name ?? "N/A"
  const recipientPhone = s.recipientPhone ?? s.recipient_phone ?? "N/A"

  return { streetAddress, cityTown, recipientName, recipientPhone }
}

function ReceiptNotFoundState() {
  return (
    <div className='mx-auto max-w-xl text-center py-16 px-6 space-y-6'>
      <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive'>
        <IconReceipt className='size-7' />
      </div>
      <div className='space-y-2'>
        <h2 className='text-2xl font-bold tracking-tight text-foreground'>
          Receipt Not Found
        </h2>
        <p className='text-sm text-muted-foreground leading-relaxed'>
          We couldn&apos;t retrieve the confirmation details for this order. It
          might be processing or is currently private. If you received a payment
          confirmation, your order is secure!
        </p>
      </div>
      <Link
        href='/'
        className={cn(
          buttonVariants({ variant: "default" }),
          "h-11 rounded-2xl text-sm font-semibold inline-flex items-center px-6",
        )}
      >
        Return to Shop
      </Link>
    </div>
  )
}

function getPaymentMethodLabel(method: string | null): string {
  if (method === "mpesa") return "M-Pesa STK Push"
  if (method === "paypal") return "PayPal Express"
  return "Not recorded"
}

function sanitizeOrderReceipt(order: OrderReceiptRow) {
  const isPreorder = order.bag_type === "preorder"
  const isProcessing = order.status === "processing"
  const paymentStatusText = isProcessing
    ? isPreorder
      ? "Deposit Cleared"
      : "Payment Cleared"
    : "Awaiting Clearing"

  return {
    isPreorder,
    orderNumber: order.order_number ?? "N/A",
    customerEmail: order.customer_email ?? "",
    amountDueNow: order.amount_due_now ?? 0,
    balanceDue: order.balance_due ?? 0,
    subtotal: order.subtotal ?? 0,
    shippingCost: order.shipping_cost ?? 0,
    discountValue: order.discount_value ?? 0,
    discountCode: order.discount_code,
    totalDue: order.total_due ?? 0,
    status: order.status ?? "",
    paymentStatusText,
    selectedMethod: getPaymentMethodLabel(order.payment_method),
  }
}

function ConfirmationHeroBanner({
  isPreorder,
  amountDueNow,
  balanceDue,
  customerEmail,
}: {
  isPreorder: boolean
  amountDueNow: number
  balanceDue: number
  customerEmail: string
}) {
  return (
    <div className='text-center space-y-4 max-w-2xl mx-auto'>
      <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success'>
        <IconCheck className='size-8' />
      </div>
      <div className='space-y-1'>
        <p className='text-xs font-bold text-success uppercase tracking-wider'>
          {isPreorder ? "Preorder Deposit Verified" : "Payment Verified"}
        </p>
        <h1 className='text-3xl font-extrabold tracking-tight text-foreground md:text-4xl'>
          Thank you for your order!
        </h1>
        <p className='text-sm text-muted-foreground leading-relaxed'>
          {isPreorder ? (
            <>
              We&apos;ve received your deposit payment of{" "}
              <strong className='text-foreground font-mono'>
                {formatPrice(amountDueNow)}
              </strong>{" "}
              and are preparing your preorder. The remaining balance of{" "}
              <strong className='text-foreground font-mono'>
                {formatPrice(balanceDue)}
              </strong>{" "}
              will be due upon delivery. A confirmation receipt has been sent to{" "}
              <strong className='text-foreground'>{customerEmail}</strong>.
            </>
          ) : (
            <>
              We&apos;ve received your payment and are preparing your order. A
              confirmation receipt has been sent to{" "}
              <strong className='text-foreground'>{customerEmail}</strong>.
            </>
          )}
        </p>
      </div>
    </div>
  )
}

function ReceiptItemsList({ items }: { items: OrderItemRow[] }) {
  return (
    <div className='space-y-4 divide-y divide-border/10'>
      {items.map((item, idx) => (
        <div
          key={item.id}
          className={`flex justify-between items-start gap-4 ${idx > 0 ? "pt-4" : ""}`}
        >
          <div className='space-y-0.5'>
            <h4 className='text-sm font-bold text-foreground leading-snug'>
              {item.product_name}
            </h4>
            {item.sku && (
              <p className='text-xs text-muted-foreground font-medium'>
                SKU: {item.sku}
              </p>
            )}
            <p className='text-xs text-muted-foreground font-semibold mt-1 font-mono'>
              {formatPrice(item.unit_price ?? 0)} × {item.order_quantity}
            </p>
          </div>
          <span className='text-sm font-bold text-foreground shrink-0 font-mono'>
            {formatPrice(item.total_price ?? 0)}
          </span>
        </div>
      ))}
    </div>
  )
}

function ReceiptTotalsSummary({
  isPreorder,
  subtotal,
  shippingCost,
  discountValue,
  discountCode,
  totalDue,
  amountDueNow,
  balanceDue,
}: {
  isPreorder: boolean
  subtotal: number
  shippingCost: number
  discountValue: number
  discountCode: string | null
  totalDue: number
  amountDueNow: number
  balanceDue: number
}) {
  return (
    <div className='border-t border-border/20 pt-4 space-y-2 text-sm'>
      <div className='flex justify-between text-muted-foreground'>
        <span>Subtotal</span>
        <span className='font-medium text-foreground font-mono'>
          {formatPrice(subtotal)}
        </span>
      </div>
      <div className='flex justify-between text-muted-foreground'>
        <span>Shipping</span>
        <span className='font-medium text-foreground font-mono'>
          {formatPrice(shippingCost)}
        </span>
      </div>
      {discountValue > 0 && (
        <div className='flex justify-between text-success'>
          <span>Discount ({discountCode})</span>
          <span className='font-bold font-mono'>
            -{formatPrice(discountValue)}
          </span>
        </div>
      )}
      <div className='flex justify-between border-t border-border/10 pt-3 text-sm font-semibold text-foreground'>
        <span>Total Order Value</span>
        <span className='text-foreground font-bold font-mono'>
          {formatPrice(totalDue)}
        </span>
      </div>
      {isPreorder ? (
        <>
          <div className='flex justify-between text-sm font-bold text-success pt-1'>
            <span>Deposit Paid Now</span>
            <span className='font-mono'>{formatPrice(amountDueNow)}</span>
          </div>
          <div className='flex justify-between text-sm font-extrabold text-primary pt-2 border-t border-border/10'>
            <span>Balance Due on Delivery</span>
            <span className='font-mono'>{formatPrice(balanceDue)}</span>
          </div>
        </>
      ) : (
        <div className='flex justify-between border-t border-border/10 pt-2 text-base font-extrabold text-foreground'>
          <span>Total Paid</span>
          <span className='text-primary font-mono'>
            {formatPrice(amountDueNow || totalDue)}
          </span>
        </div>
      )}
    </div>
  )
}

function DeliveryCard({
  recipientName,
  streetAddress,
  cityTown,
  recipientPhone,
}: {
  recipientName: string
  streetAddress: string
  cityTown: string
  recipientPhone: string
}) {
  return (
    <div className='rounded-2xl border border-border/40 bg-card p-5 space-y-3 shadow-xs'>
      <h3 className='text-sm font-bold text-foreground flex items-center gap-1.5'>
        <IconTruck className='size-4 text-primary' />
        Delivery Information
      </h3>
      <div className='text-xs text-muted-foreground space-y-1 font-medium'>
        <p className='font-bold text-foreground mb-1'>{recipientName}</p>
        <p>{streetAddress}</p>
        <p>{cityTown}</p>
        <p className='pt-1 text-muted-foreground/80'>Phone: {recipientPhone}</p>
      </div>
    </div>
  )
}

function PaymentMethodCard({
  paymentStatusText,
  selectedMethod,
  status,
}: {
  paymentStatusText: string
  selectedMethod: string
  status: string
}) {
  return (
    <div className='rounded-2xl border border-border/40 bg-card p-5 space-y-3 shadow-xs'>
      <h3 className='text-sm font-bold text-foreground flex items-center gap-1.5'>
        <IconCreditCard className='size-4 text-primary' />
        Payment Method
      </h3>
      <div className='text-xs text-muted-foreground space-y-1 font-medium'>
        <p className='font-bold text-foreground mb-1 uppercase tracking-wider'>
          {paymentStatusText}
        </p>
        <p className='flex items-center gap-1 text-foreground font-semibold'>
          Selected: {selectedMethod}
        </p>
        <p className='pt-1 text-muted-foreground/80'>
          Status: <strong className='text-success capitalize'>{status}</strong>
        </p>
      </div>
    </div>
  )
}

function RegisteredAccountBlock() {
  return (
    <div className='rounded-3xl border border-border bg-card p-6 shadow-xs text-center space-y-4'>
      <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary'>
        <IconUser className='size-6' />
      </div>
      <div className='space-y-1'>
        <h4 className='text-base font-bold text-foreground'>
          Registered Account
        </h4>
        <p className='text-sm text-muted-foreground max-w-xs mx-auto leading-relaxed'>
          Your order is tied to your profile. You can view progress, track
          shipments, and manage your account anytime in your history ledger.
        </p>
      </div>
      <Link
        href='/account'
        className={cn(
          buttonVariants({ variant: "default" }),
          "w-full h-11 rounded-2xl text-sm font-semibold mt-2 flex items-center justify-center gap-2",
        )}
      >
        View Order History
        <IconArrowRight className='size-4' />
      </Link>
    </div>
  )
}

function CustomerSupportNotice() {
  return (
    <div className='rounded-2xl bg-muted/30 border border-border/10 p-5 text-xs text-muted-foreground leading-relaxed space-y-1.5'>
      <h5 className='font-bold text-foreground'>Need Assistance?</h5>
      <p>
        If you have any questions about this purchase or shipment tracking
        details, our support channels are open 24/7.
      </p>
      <p className='pt-1'>
        Email:{" "}
        <span className='text-primary font-semibold'>support@pedie.tech</span>
      </p>
    </div>
  )
}

export default async function ConfirmationPage({
  searchParams,
}: ConfirmationPageProps) {
  const resolvedSearchParams = await searchParams
  const orderId = resolvedSearchParams.orderId

  if (!orderId) {
    redirect("/")
  }

  const user = await getUser()
  const receipt = await getConfirmedOrder(orderId)

  if (!receipt) {
    return <ReceiptNotFoundState />
  }

  const { order, items } = receipt
  const jsonLd = await getOrderSeoJsonLd(orderId)
  const addr = getAddressDetails(order.shipping_address)
  const s = sanitizeOrderReceipt(order)
  const seoHtml = getSeoHtml(jsonLd)

  return (
    <div className='mx-auto max-w-4xl px-4 py-8 md:py-12 animate-fadeIn space-y-10'>
      {seoHtml && (
        <script type='application/ld+json' dangerouslySetInnerHTML={seoHtml} />
      )}

      <ConfirmationHeroBanner
        isPreorder={s.isPreorder}
        amountDueNow={s.amountDueNow}
        balanceDue={s.balanceDue}
        customerEmail={s.customerEmail}
      />

      <div className='grid grid-cols-1 gap-8 md:grid-cols-12 items-start'>
        <div className='md:col-span-7 space-y-6'>
          <div className='rounded-3xl border border-border bg-card p-6 shadow-xs space-y-6'>
            <div className='flex items-center justify-between border-b border-border/20 pb-4'>
              <h2 className='text-base font-bold text-foreground flex items-center gap-2'>
                <IconReceipt className='size-5 text-primary' />
                Receipt Details
              </h2>
              <Badge
                variant='secondary'
                size='sm'
                className='rounded-full px-3'
              >
                Order #{s.orderNumber}
              </Badge>
            </div>

            <ReceiptItemsList items={items} />

            <ReceiptTotalsSummary
              isPreorder={s.isPreorder}
              subtotal={s.subtotal}
              shippingCost={s.shippingCost}
              discountValue={s.discountValue}
              discountCode={s.discountCode}
              totalDue={s.totalDue}
              amountDueNow={s.amountDueNow}
              balanceDue={s.balanceDue}
            />
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
            <DeliveryCard
              recipientName={addr.recipientName}
              streetAddress={addr.streetAddress}
              cityTown={addr.cityTown}
              recipientPhone={addr.recipientPhone}
            />

            <PaymentMethodCard
              paymentStatusText={s.paymentStatusText}
              selectedMethod={s.selectedMethod}
              status={s.status}
            />
          </div>
        </div>

        <div className='md:col-span-5 space-y-6'>
          {!order.customer_id ? (
            <GuestAccountAccess
              orderId={order.id ?? orderId}
              email={s.customerEmail}
              isAuthenticated={Boolean(user)}
            />
          ) : (
            <RegisteredAccountBlock />
          )}

          <div className='rounded-2xl border border-border/10 bg-muted/30 p-5 text-xs leading-relaxed text-muted-foreground space-y-2'>
            <h5 className='font-bold text-foreground'>Your receipt</h5>
            <p>
              We emailed your receipt to{" "}
              <span className='font-semibold text-foreground'>
                {s.customerEmail}
              </span>
              . Not there? Check spam, or resend it below.
            </p>
            <ResendReceiptButton orderId={order.id ?? orderId} />
          </div>

          <CustomerSupportNotice />
        </div>
      </div>
    </div>
  )
}
