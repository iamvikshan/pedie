"use client"

import type { CheckoutPrefillData } from "@/lib/data/orders"
import { postalAddressSchema } from "@schemas/checkout"
import type { publicOrdersRowSchema } from "@schemas/supazod"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { IconCreditCard, IconMail, IconTruck } from "@tabler/icons-react"
import type { z } from "@schemas/supazod"
import { StepIndicator, type Step } from "@components/ui/step-indicator"
import { Button } from "@/components/ui/button"
import { ContactForm } from "./contact-form"
import { ShippingForm } from "./shipping-form"
import { InlineSignIn } from "./inline-sign-in"
import { PaymentMethods } from "./payment-methods"

type StepKey = "contact" | "delivery" | "payment"

const STEP_KEYS: readonly StepKey[] = ["contact", "delivery", "payment"]

const STEPS: Step[] = [
  { key: "contact", label: "Contact" },
  { key: "delivery", label: "Delivery" },
  { key: "payment", label: "Payment" },
]

type CheckoutFlowProps = {
  order: z.infer<typeof publicOrdersRowSchema>
  prefillData: CheckoutPrefillData | null
  // Live deposit/total from vw_bag_totals — correct for a bag (live) and a
  // frozen order alike. Freeze-on-pay needs the live value before the order
  // is committed, so we never read order.amount_due_now (0 until frozen).
  amountDueNow: number
  isAuthenticated: boolean
}

/**
 * Tabbed checkout: one step visible at a time (Contact → Delivery → Payment)
 * behind a clickable step indicator. The active step is derived purely from the
 * DB row (auto-advances as the order is filled in via server actions); an
 * `editingStep` override lets the
 * shopper jump back to a completed step — but only while the order is an
 * editable bag. Once it freezes to payment_due, contact/delivery lock.
 */
export function CheckoutFlow({
  order,
  prefillData,
  amountDueNow,
  isAuthenticated,
}: CheckoutFlowProps) {
  const router = useRouter()
  const [showInlineSignIn, setShowInlineSignIn] = useState(false)
  const [terminalMessage, setTerminalMessage] = useState("")
  const [editingStep, setEditingStep] = useState<StepKey | null>(null)

  const isEditable = order.status === "bag"
  const derivedStep: StepKey = !order.contact_email
    ? "contact"
    : !order.shipping_address
      ? "delivery"
      : "payment"
  const activeStep: StepKey =
    editingStep && isEditable ? editingStep : derivedStep
  const activeIndex = STEP_KEYS.indexOf(activeStep)
  const derivedIndex = STEP_KEYS.indexOf(derivedStep)

  const clearEditing = useCallback(() => {
    setEditingStep(null)
  }, [])

  // Jump back to any step already reached. Clicking the furthest (derived)
  // step just clears the override so we follow the DB again.
  const handleStepClick = useCallback(
    (index: number) => {
      const key = STEP_KEYS[index]
      if (!key) return
      setEditingStep(key === derivedStep ? null : key)
    },
    [derivedStep],
  )

  const isStepClickable = useCallback(
    (index: number) => isEditable && index <= derivedIndex,
    [isEditable, derivedIndex],
  )

  const handleShowInlineSignIn = useCallback(() => {
    setShowInlineSignIn(true)
  }, [])
  const handleHideInlineSignIn = useCallback(() => {
    setShowInlineSignIn(false)
  }, [])

  const handleMpesaSuccess = useCallback(
    (receiptNumber: string) => {
      router.push(
        `/checkout/confirmation?orderId=${order.id}&receipt=${receiptNumber}`,
      )
    },
    [order.id, router],
  )
  const handleAttemptRefundRequired = useCallback(() => {
    router.refresh()
  }, [router])
  if (terminalMessage) return <p role='alert'>{terminalMessage}</p>
  const parsedAddressResult = postalAddressSchema
    .partial()
    .safeParse(order.shipping_address)
  const shippingAddress = parsedAddressResult.success
    ? parsedAddressResult.data
    : null

  return (
    <div className='rounded-3xl border border-border/50 bg-card p-6 shadow-sm sm:p-8'>
      <StepIndicator
        steps={STEPS}
        currentIndex={activeIndex}
        onStepClick={handleStepClick}
        isStepClickable={isStepClickable}
        className='mb-8 gap-2'
      />

      {activeStep === "contact" && (
        <section className='animate-fadeIn'>
          <StepHeading
            icon={<IconMail className='h-5 w-5 text-primary' />}
            title='Contact Information'
            description="We'll send your receipt and delivery updates here."
          />
          {!isAuthenticated && (
            <Button
              variant='link'
              className='mb-4 h-auto p-0 text-sm font-medium'
              onClick={handleShowInlineSignIn}
            >
              Already have an account? Sign in
            </Button>
          )}
          {showInlineSignIn && (
            <div className='mb-4'>
              <InlineSignIn onDismiss={handleHideInlineSignIn} />
            </div>
          )}
          <ContactForm
            orderId={order.id}
            defaultEmail={order.contact_email}
            defaultPhone={order.contact_phone}
            prefillData={prefillData}
            onSuccess={clearEditing}
          />
        </section>
      )}

      {activeStep === "delivery" && (
        <section className='animate-fadeIn'>
          <StepHeading
            icon={<IconTruck className='h-5 w-5 text-primary' />}
            title='Delivery Address'
            description='Where should we deliver your order?'
          />
          <ShippingForm
            orderId={order.id}
            defaultAddress={shippingAddress}
            defaultPhone={order.contact_phone}
            prefillData={prefillData}
            onSuccess={clearEditing}
          />
        </section>
      )}

      {activeStep === "payment" && (
        <section className='animate-fadeIn space-y-6'>
          <StepHeading
            icon={<IconCreditCard className='h-5 w-5 text-primary' />}
            title='Payment'
            description='Choose how to pay — your payment is encrypted.'
          />
          <PaymentMethods
            orderId={order.id}
            amount={amountDueNow}
            phone={order.contact_phone}
            onTerminal={setTerminalMessage}
            onAttemptRefundRequired={handleAttemptRefundRequired}
            onMpesaSuccess={handleMpesaSuccess}
          />
        </section>
      )}
    </div>
  )
}

function StepHeading({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <div className='mb-6'>
      <h3 className='flex items-center gap-2 font-heading text-lg font-bold tracking-tight text-foreground'>
        {icon}
        {title}
      </h3>
      <p className='mt-1 text-sm text-muted-foreground'>{description}</p>
    </div>
  )
}
