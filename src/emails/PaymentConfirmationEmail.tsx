import { formatPrice } from "@/lib/format"
import type { PaymentAccountAction } from "@lib/email/send"
import React from "react"
import { Section, Text } from "react-email"
import {
  Cta,
  EmailHeading,
  EmailLayout,
  EmailText,
  InfoCard,
  InfoRow,
  Signoff,
} from "./_components/email-layout"

type PaymentConfirmationProps = {
  userName: string
  orderNumber: string
  items: { name: string; quantity: number; total: number }[]
  subtotal: number
  shipping: number
  total: number
  amountPaid: number
  balanceDue?: number | undefined
  isPreorder?: boolean | undefined
  paymentMethod: string
  receiptNumber?: string | null | undefined
  accountAction?: PaymentAccountAction | undefined
}

const METHOD_LABEL: Record<string, string> = {
  mpesa: "M-Pesa",
  paypal: "PayPal",
}

export const PaymentConfirmationEmail: React.FC<PaymentConfirmationProps> = ({
  userName,
  orderNumber,
  items,
  subtotal,
  shipping,
  total,
  amountPaid,
  balanceDue,
  isPreorder = false,
  paymentMethod,
  receiptNumber,
  accountAction,
}) => {
  const methodLabel = METHOD_LABEL[paymentMethod] ?? paymentMethod
  return (
    <EmailLayout
      preview={
        isPreorder
          ? `Deposit received for order #${orderNumber}.`
          : `Payment received for order #${orderNumber}.`
      }
    >
      <EmailHeading>
        {isPreorder ? "Deposit received" : "Payment received"}
      </EmailHeading>
      <EmailText>
        Thanks, {userName} — here's your receipt for order{" "}
        <strong className='text-ink'>#{orderNumber}</strong>. We've started
        getting it ready and will email you at every step.
      </EmailText>

      <InfoCard>
        {items.map((item, i) => (
          <InfoRow
            key={i}
            label={
              item.quantity > 1 ? `${item.name}  ×${item.quantity}` : item.name
            }
            value={formatPrice(item.total)}
            divider={i > 0}
          />
        ))}
        <InfoRow
          label='Subtotal'
          value={formatPrice(subtotal)}
          emphasis='muted'
          divider
        />
        <InfoRow
          label='Shipping'
          value={shipping > 0 ? formatPrice(shipping) : "Free"}
          emphasis='muted'
        />
        <InfoRow
          label='Total'
          value={formatPrice(total)}
          emphasis='strong'
          divider
        />
      </InfoCard>

      <InfoCard>
        <InfoRow
          label={isPreorder ? "Deposit paid now" : "Amount paid"}
          value={formatPrice(amountPaid)}
          emphasis='primary'
        />
        {isPreorder && balanceDue != null && balanceDue > 0 && (
          <InfoRow
            label='Balance on delivery'
            value={formatPrice(balanceDue)}
            emphasis='strong'
            divider
          />
        )}
        <InfoRow
          label='Payment method'
          value={methodLabel}
          emphasis='strong'
          divider
        />
        {receiptNumber ? (
          <InfoRow
            label='Reference'
            value={receiptNumber}
            emphasis='muted'
            divider
          />
        ) : null}
      </InfoCard>

      {accountAction ? (
        <Section className='my-5 rounded-box border border-solid border-border bg-sunken p-5 text-center'>
          <Text className='m-0 mb-1 text-sm font-bold text-ink'>
            Keep this order with you
          </Text>
          <Text className='m-0 mb-4 text-[13px] leading-5 text-ink-muted'>
            {accountAction.description}
          </Text>
          <Cta href={accountAction.url}>{accountAction.label}</Cta>
        </Section>
      ) : (
        <EmailText>
          No account needed — your order is confirmed and safe with us, and
          we'll keep you posted by email. Have a question about this order? Just
          reply to this message and a real person will help.
        </EmailText>
      )}

      <Signoff />
    </EmailLayout>
  )
}

export default PaymentConfirmationEmail
