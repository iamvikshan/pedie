import React from "react"
import {
  EmailHeading,
  EmailLayout,
  EmailText,
  InfoCard,
  InfoRow,
  Signoff,
} from "./_components/email-layout"

type ShippingUpdateProps = {
  userName: string
  orderId: string
  trackingInfo?: string
  carrier?: string
}

export const ShippingUpdateEmail: React.FC<ShippingUpdateProps> = ({
  userName,
  orderId,
  trackingInfo,
  carrier,
}) => {
  return (
    <EmailLayout preview={`Order ${orderId} is on its way.`}>
      <EmailHeading>Your order is on its way</EmailHeading>
      <EmailText>
        Good news, {userName} — order{" "}
        <strong className='text-ink'>#{orderId}</strong> has shipped and is
        heading your way.
      </EmailText>

      {trackingInfo ? (
        <InfoCard>
          <InfoRow
            label='Tracking number'
            value={trackingInfo}
            emphasis='strong'
          />
          {carrier && (
            <InfoRow label='Carrier' value={carrier} emphasis='muted' divider />
          )}
        </InfoCard>
      ) : (
        <EmailText>
          Tracking details aren't available yet — we'll send them as soon as the
          carrier provides them.
        </EmailText>
      )}

      <Signoff />
    </EmailLayout>
  )
}

export default ShippingUpdateEmail
