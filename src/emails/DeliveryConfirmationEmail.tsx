import React from "react"
import {
  EmailHeading,
  EmailLayout,
  EmailText,
  Signoff,
} from "./_components/email-layout"

type DeliveryConfirmationProps = {
  userName: string
  orderId: string
}

export const DeliveryConfirmationEmail: React.FC<DeliveryConfirmationProps> = ({
  userName,
  orderId,
}) => {
  return (
    <EmailLayout preview={`Order ${orderId} delivered — enjoy!`}>
      <EmailHeading>Delivered — enjoy your device</EmailHeading>
      <EmailText>
        Order <strong className='text-ink'>#{orderId}</strong> has been marked
        as delivered. Thanks for shopping with Pedie, {userName}.
      </EmailText>
      <EmailText>
        Something not right with your device? Just reply to this email — our
        warranty has you covered and we're happy to help.
      </EmailText>
      <Signoff />
    </EmailLayout>
  )
}

export default DeliveryConfirmationEmail
