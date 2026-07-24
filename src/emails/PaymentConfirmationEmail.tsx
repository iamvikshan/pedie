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
  orderId: string
  amount: number
  totalAmount?: number | undefined
  balanceDue?: number | undefined
  isPreorder?: boolean | undefined
  paymentMethod: string
  receiptNumber: string
  accountAction?: PaymentAccountAction | undefined
}

const METHOD_LABEL: Record<string, string> = {
  mpesa: "M-Pesa",
  paypal: "PayPal",
}

export const PaymentConfirmationEmail: React.FC<PaymentConfirmationProps> = ({
  userName,
  orderId,
  amount,
  totalAmount,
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
          ? "Deposit received — your preorder is reserved."
          : "Payment received — thank you."
      }
    >
      <EmailHeading>
        {isPreorder ? "Deposit received" : "Payment received"}
      </EmailHeading>
      <EmailText>
        Thanks, {userName} — we've confirmed your{" "}
        {isPreorder ? "preorder deposit" : "payment"} for order{" "}
        <strong className='text-ink'>#{orderId}</strong>.
      </EmailText>

      <InfoCard>
        {isPreorder && totalAmount != null && (
          <InfoRow label='Total order value' value={formatPrice(totalAmount)} />
        )}
        <InfoRow
          label={isPreorder ? "Deposit paid now" : "Amount paid"}
          value={formatPrice(amount)}
          emphasis='primary'
          divider={isPreorder && totalAmount != null}
        />
        {isPreorder && balanceDue != null && balanceDue > 0 && (
          <InfoRow
            label='Balance on delivery'
            value={formatPrice(balanceDue)}
            emphasis='strong'
            divider
          />
        )}
      </InfoCard>

      <InfoCard>
        <InfoRow label='Payment method' value={methodLabel} emphasis='strong' />
        <InfoRow
          label='Reference'
          value={receiptNumber}
          emphasis='muted'
          divider
        />
      </InfoCard>

      {accountAction && (
        <Section className='my-5 rounded-box border border-solid border-border bg-sunken p-5 text-center'>
          <Text className='m-0 mb-1 text-sm font-bold text-ink'>
            Keep this order with you
          </Text>
          <Text className='m-0 mb-4 text-[13px] leading-5 text-ink-muted'>
            {accountAction.description}
          </Text>
          <Cta href={accountAction.url}>{accountAction.label}</Cta>
        </Section>
      )}

      <Signoff />
    </EmailLayout>
  )
}

export default PaymentConfirmationEmail
