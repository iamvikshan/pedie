import React from "react"
import {
  EmailHeading,
  EmailLayout,
  EmailText,
  InfoCard,
  InfoRow,
  Signoff,
} from "./_components/email-layout"

type OrderCancelledProps = {
  userName: string
  orderId: string
  reason?: string
}

export const OrderCancelledEmail: React.FC<OrderCancelledProps> = ({
  userName,
  orderId,
  reason,
}) => {
  return (
    <EmailLayout preview={`Order ${orderId} has been cancelled.`}>
      <EmailHeading>Your order has been cancelled</EmailHeading>
      <EmailText>
        Order <strong className='text-ink'>#{orderId}</strong> has been
        cancelled, {userName}. Any hold on your payment will be released, and
        anything already captured will be refunded.
      </EmailText>

      {reason && (
        <InfoCard>
          <InfoRow label='Reason' value={reason} emphasis='strong' />
        </InfoCard>
      )}

      <EmailText>
        Changed your mind or think this was a mistake? Reply to this email and
        we'll sort it out.
      </EmailText>
      <Signoff />
    </EmailLayout>
  )
}

export default OrderCancelledEmail
