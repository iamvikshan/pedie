"use client"

import type { CheckoutPrefillData } from "@/lib/data/orders"
import { postalAddressSchema } from "@schemas/checkout"
import type { publicOrdersRowSchema } from "@schemas/supazod"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { TbCheck, TbCreditCard, TbMail, TbTruck } from "react-icons/tb"
import type { z } from "zod"
import { CheckoutSubmit } from "./checkout-submit"
import { ContactForm, ShippingForm } from "./contact-shipping-form"
import { InlineSignIn } from "./inline-sign-in"
import { MpesaPayment } from "./mpesa-payment"
import { PaymentSelector } from "./payment-selector"
import { PaypalPayment } from "./paypal-payment"

type CheckoutAccordionProps = {
  order: z.infer<typeof publicOrdersRowSchema>
  prefillData: CheckoutPrefillData | null
  itemsCount: number
  isAuthenticated: boolean
}

export function CheckoutAccordion({
  order,
  prefillData,
  itemsCount,
  isAuthenticated,
}: CheckoutAccordionProps) {
  const [showInlineSignIn, setShowInlineSignIn] = useState(false)
  // A shopper can reopen a completed step to fix a typo. This override wins
  // over the DB-derived step, but only while the order is still an editable
  // bag — once it freezes to payment_due, contact/address are locked.
  const [editingStep, setEditingStep] = useState<"contact" | "delivery" | null>(
    null,
  )

  // Zombie UI - Derive active states purely from DB row data
  const isContactCompleted = !!order.contact_email
  const isDeliveryCompleted = !!order.contact_email && !!order.shipping_address
  const isEditable = order.status === "bag"

  const derivedStep: "contact" | "delivery" | "payment" = !order.contact_email
    ? "contact"
    : !order.shipping_address
      ? "delivery"
      : "payment"
  const activeStep = editingStep && isEditable ? editingStep : derivedStep

  const clearEditing = useCallback(() => {
    setEditingStep(null)
  }, [])
  const handleEditContact = useCallback(() => {
    setEditingStep("contact")
  }, [])
  const handleEditDelivery = useCallback(() => {
    setEditingStep("delivery")
  }, [])

  const parsedAddressResult = postalAddressSchema
    .partial()
    .safeParse(order.shipping_address)
  const shippingAddress = parsedAddressResult.success
    ? parsedAddressResult.data
    : null

  return (
    <div className='space-y-6'>
      {/* STEP 1: CONTACT */}
      <ContactStep
        orderId={order.id}
        activeStep={activeStep}
        isCompleted={isContactCompleted}
        isEditable={isEditable}
        onEdit={handleEditContact}
        onEditComplete={clearEditing}
        email={order.contact_email}
        phone={order.contact_phone}
        prefillData={prefillData}
        showInlineSignIn={showInlineSignIn}
        onToggleInlineSignIn={setShowInlineSignIn}
        isAuthenticated={isAuthenticated}
      />

      {/* STEP 2: DELIVERY */}
      <DeliveryStep
        orderId={order.id}
        activeStep={activeStep}
        isCompleted={isDeliveryCompleted}
        isEditable={isEditable}
        onEdit={handleEditDelivery}
        onEditComplete={clearEditing}
        shippingAddress={shippingAddress}
        contactPhone={order.contact_phone}
        prefillData={prefillData}
      />

      {/* STEP 3: PAYMENT */}
      <PaymentStep
        activeStep={activeStep}
        orderId={order.id}
        contactEmail={order.contact_email}
        contactPhone={order.contact_phone}
        shippingAddress={shippingAddress}
        itemsCount={itemsCount}
        orderStatus={order.status}
        amountDueNow={order.amount_due_now}
      />
    </div>
  )
}

type ContactStepProps = {
  orderId: string
  activeStep: "contact" | "delivery" | "payment"
  isCompleted: boolean
  isEditable: boolean
  onEdit: () => void
  onEditComplete: () => void
  email: string | null
  phone: string | null
  prefillData: CheckoutPrefillData | null
  showInlineSignIn: boolean
  onToggleInlineSignIn: (value: boolean) => void
  isAuthenticated: boolean
}

function ContactStep({
  orderId,
  activeStep,
  isCompleted,
  isEditable,
  onEdit,
  onEditComplete,
  email,
  phone,
  prefillData,
  showInlineSignIn,
  onToggleInlineSignIn,
  isAuthenticated,
}: ContactStepProps) {
  const handleShowInlineSignIn = useCallback(() => {
    onToggleInlineSignIn(true)
  }, [onToggleInlineSignIn])

  const handleHideInlineSignIn = useCallback(() => {
    onToggleInlineSignIn(false)
  }, [onToggleInlineSignIn])

  return (
    <div
      className={`rounded-3xl border border-border/50 bg-surface p-6 shadow-sm transition-all duration-300 ${
        activeStep !== "contact" && !isCompleted ? "opacity-60" : ""
      }`}
    >
      <div className='flex items-start justify-between'>
        <div className='flex items-center gap-4'>
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold transition-all duration-300 ${
              isCompleted
                ? "bg-primary/10 text-primary"
                : activeStep === "contact"
                  ? "bg-primary text-white"
                  : "bg-surface-variant text-ink-muted"
            }`}
          >
            {isCompleted ? <TbCheck className='h-5 w-5' /> : "1"}
          </div>
          <div>
            <h3 className='font-heading text-lg font-bold tracking-tight text-ink flex items-center gap-2'>
              <TbMail className='h-5 w-5 text-primary' />
              Contact Information
            </h3>
            {!isCompleted && activeStep !== "contact" && (
              <p className='text-sm text-ink-muted mt-1'>
                Pending contact verification
              </p>
            )}
            {isCompleted && activeStep !== "contact" && (
              <p className='text-sm font-medium text-ink-muted mt-1'>
                {email} {phone ? `(${phone})` : ""}
              </p>
            )}
          </div>
        </div>
        {isEditable && isCompleted && activeStep !== "contact" && (
          <button
            type='button'
            onClick={onEdit}
            className='shrink-0 text-xs font-semibold text-primary underline-offset-4 hover:underline'
          >
            Edit
          </button>
        )}
      </div>

      {activeStep === "contact" && (
        <div className='mt-6 border-t border-border/30 pt-6 animate-fadeIn'>
          <p className='text-sm text-ink-muted mb-4'>
            Enter your email address to receive delivery status and purchase
            notifications.
          </p>
          {!isAuthenticated && (
            <button
              type='button'
              className='mb-4 text-sm font-medium text-primary underline-offset-4 hover:underline'
              onClick={handleShowInlineSignIn}
            >
              Already have an account? Sign in
            </button>
          )}
          {showInlineSignIn && (
            <div className='mb-4'>
              <InlineSignIn onDismiss={handleHideInlineSignIn} />
            </div>
          )}
          <ContactForm
            orderId={orderId}
            defaultEmail={email}
            defaultPhone={phone}
            prefillData={prefillData}
            onSuccess={onEditComplete}
          />
        </div>
      )}
    </div>
  )
}

type DeliveryStepProps = {
  orderId: string
  activeStep: "contact" | "delivery" | "payment"
  isCompleted: boolean
  isEditable: boolean
  onEdit: () => void
  onEditComplete: () => void
  shippingAddress: z.infer<
    ReturnType<typeof postalAddressSchema.partial>
  > | null
  contactPhone: string | null
  prefillData: CheckoutPrefillData | null
}

function DeliveryStep({
  orderId,
  activeStep,
  isCompleted,
  isEditable,
  onEdit,
  onEditComplete,
  shippingAddress,
  contactPhone,
  prefillData,
}: DeliveryStepProps) {
  const getShippingSummary = () => {
    if (!shippingAddress) return ""
    try {
      const typed = shippingAddress as Record<string, unknown>
      const name =
        (typed.recipientName as string | undefined) ??
        (typed.recipient_name as string | undefined) ??
        ""
      const locality =
        (typed.addressLocality as string | undefined) ??
        (typed.city_or_town as string | undefined) ??
        ""
      return `${name} — ${locality}`
    } catch {
      return "Address captured"
    }
  }

  return (
    <div
      className={`rounded-3xl border border-border/50 bg-surface p-6 shadow-sm transition-all duration-300 ${
        activeStep !== "delivery" && !isCompleted ? "opacity-60" : ""
      }`}
    >
      <div className='flex items-start justify-between'>
        <div className='flex items-center gap-4'>
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold transition-all duration-300 ${
              isCompleted
                ? "bg-primary/10 text-primary"
                : activeStep === "delivery"
                  ? "bg-primary text-white"
                  : "bg-surface-variant text-ink-muted"
            }`}
          >
            {isCompleted ? <TbCheck className='h-5 w-5' /> : "2"}
          </div>
          <div>
            <h3 className='font-heading text-lg font-bold tracking-tight text-ink flex items-center gap-2'>
              <TbTruck className='h-5 w-5 text-primary' />
              Delivery Address
            </h3>
            {!isCompleted && activeStep !== "delivery" && (
              <p className='text-sm text-ink-muted mt-1'>
                Pending address capture
              </p>
            )}
            {isCompleted && activeStep !== "delivery" && (
              <p className='text-sm font-medium text-ink-muted mt-1'>
                {getShippingSummary()}
              </p>
            )}
          </div>
        </div>
        {isEditable && isCompleted && activeStep !== "delivery" && (
          <button
            type='button'
            onClick={onEdit}
            className='shrink-0 text-xs font-semibold text-primary underline-offset-4 hover:underline'
          >
            Edit
          </button>
        )}
      </div>

      {activeStep === "delivery" && (
        <div className='mt-6 border-t border-border/30 pt-6 animate-fadeIn'>
          <p className='text-sm text-ink-muted mb-4'>
            Provide your delivery instructions and physical address location.
          </p>
          <ShippingForm
            orderId={orderId}
            defaultAddress={shippingAddress}
            defaultPhone={contactPhone}
            prefillData={prefillData}
            onSuccess={onEditComplete}
          />
        </div>
      )}
    </div>
  )
}

type PaymentStepProps = {
  activeStep: "contact" | "delivery" | "payment"
  orderId: string
  contactEmail: string | null
  contactPhone: string | null
  shippingAddress: z.infer<
    ReturnType<typeof postalAddressSchema.partial>
  > | null
  itemsCount: number
  orderStatus: string
  amountDueNow: number
}

function PaymentStep({
  activeStep,
  orderId,
  contactEmail,
  contactPhone,
  shippingAddress,
  itemsCount,
  orderStatus,
  amountDueNow,
}: PaymentStepProps) {
  const router = useRouter()
  const [selectedMethod, setSelectedMethod] = useState<
    "mpesa" | "paypal" | null
  >(null)
  const [paymentError, setPaymentError] = useState<string | null>(null)

  const handleMpesaSuccess = useCallback(
    (receiptNumber: string) => {
      router.push(
        `/checkout/confirmation?orderId=${orderId}&receipt=${receiptNumber}`,
      )
    },
    [orderId, router],
  )

  const handlePaypalSuccess = useCallback(
    (paypalOrderId: string) => {
      router.push(
        `/checkout/confirmation?orderId=${orderId}&paypalId=${paypalOrderId}`,
      )
    },
    [orderId, router],
  )

  const handlePaymentError = useCallback((error: string) => {
    setPaymentError(error)
  }, [])

  return (
    <div
      className={`rounded-3xl border border-border/50 bg-surface p-6 shadow-sm transition-all duration-300 ${
        activeStep !== "payment" ? "opacity-60" : ""
      }`}
    >
      <div className='flex items-start justify-between'>
        <div className='flex items-center gap-4'>
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold transition-all duration-300 ${
              activeStep === "payment"
                ? "bg-primary text-white"
                : "bg-surface-variant text-ink-muted"
            }`}
          >
            3
          </div>
          <div>
            <h3 className='font-heading text-lg font-bold tracking-tight text-ink flex items-center gap-2'>
              <TbCreditCard className='h-5 w-5 text-primary' />
              Payment
            </h3>
            {activeStep !== "payment" && (
              <p className='text-sm text-ink-muted mt-1'>
                Payment options unlock after delivery address is completed
              </p>
            )}
          </div>
        </div>
      </div>

      {activeStep === "payment" && (
        <div className='mt-6 border-t border-border/30 pt-6 animate-fadeIn space-y-6'>
          {orderStatus === "payment_due" ? (
            <>
              {paymentError && (
                <div className='rounded-lg bg-error-bg text-error p-3 text-sm'>
                  {paymentError}
                </div>
              )}

              <PaymentSelector
                selected={selectedMethod}
                onSelect={setSelectedMethod}
              />

              {selectedMethod === "mpesa" && (
                <div className='border-t border-border/30 pt-6 animate-fadeIn'>
                  <MpesaPayment
                    amount={amountDueNow}
                    order_id={orderId}
                    phone={contactPhone}
                    onSuccess={handleMpesaSuccess}
                    onError={handlePaymentError}
                  />
                </div>
              )}

              {selectedMethod === "paypal" && (
                <div className='border-t border-border/30 pt-6 animate-fadeIn'>
                  <PaypalPayment
                    order_id={orderId}
                    onSuccess={handlePaypalSuccess}
                    onError={handlePaymentError}
                  />
                </div>
              )}
            </>
          ) : (
            <>
              <p className='text-sm text-ink-muted mb-4'>
                Review your information above, then proceed to finalize your
                order.
              </p>
              <CheckoutSubmit
                orderId={orderId}
                contactEmail={contactEmail}
                contactPhone={contactPhone}
                shippingAddress={shippingAddress}
                itemsCount={itemsCount}
              />
            </>
          )}
        </div>
      )}
    </div>
  )
}
