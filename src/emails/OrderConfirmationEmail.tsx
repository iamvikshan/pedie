import React from "react"
import { formatPrice } from "@/lib/format"
import { SITE_URL } from "@/config"
import {
  Cta,
  EmailHeading,
  EmailLayout,
  EmailText,
  InfoCard,
  InfoRow,
  Signoff,
} from "./_components/email-layout"

type OrderConfirmationProps = {
  userName: string
  orderId: string
  items: { name: string; price: number }[]
  total: number
}

export const OrderConfirmationEmail: React.FC<OrderConfirmationProps> = ({
  userName,
  orderId,
  items,
  total,
}) => {
  return (
    <EmailLayout preview={`Order ${orderId} confirmed — we're on it.`}>
      <EmailHeading>Thanks, {userName} — your order is in</EmailHeading>
      <EmailText>
        We've received your order and started getting it ready. Here's a quick
        summary for order <strong className='text-ink'>#{orderId}</strong>.
      </EmailText>

      <InfoCard>
        {items.map((item, i) => (
          <InfoRow
            key={i}
            label={item.name}
            value={formatPrice(item.price)}
            divider={i > 0}
          />
        ))}
        <InfoRow
          label='Total'
          value={formatPrice(total)}
          emphasis='strong'
          divider
        />
      </InfoCard>

      <EmailText>
        We'll email you again the moment it ships. You can track everything from
        your orders page.
      </EmailText>
      <Cta href={`${SITE_URL}/account`}>View your order</Cta>
      <Signoff />
    </EmailLayout>
  )
}

export default OrderConfirmationEmail
