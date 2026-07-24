import React from "react"
import {
  EmailHeading,
  EmailLayout,
  EmailText,
  Signoff,
} from "./_components/email-layout"

type RefundConfirmationProps = {
  userName: string
  orderId: string
}

export const RefundConfirmationEmail: React.FC<RefundConfirmationProps> = ({
  userName,
  orderId,
}) => {
  return (
    <EmailLayout preview={`Refund processed for order ${orderId}.`}>
      <EmailHeading>Your refund is on its way</EmailHeading>
      <EmailText>
        We've processed the refund for order{" "}
        <strong className='text-ink'>#{orderId}</strong>, {userName}. It's been
        credited back to your original payment method.
      </EmailText>
      <EmailText>
        Depending on your bank or M-Pesa, it can take a few business days to
        appear. If you don't see it after that, just reply and we'll chase it
        down.
      </EmailText>
      <Signoff />
    </EmailLayout>
  )
}

export default RefundConfirmationEmail
