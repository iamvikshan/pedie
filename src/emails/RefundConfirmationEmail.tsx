import React from 'react'
import {
  Html,
  Head,
  Body,
  Container,
  Text,
  Tailwind,
  Preview,
} from 'react-email'

type RefundConfirmationProps = {
  userName: string
  orderId: string
}

export const RefundConfirmationEmail: React.FC<RefundConfirmationProps> = ({
  userName,
  orderId,
}) => {
  return (
    <Html>
      <Head />
      <Preview>Refund processed. Your payment has been refunded.</Preview>
      <Tailwind>
        <Body className='bg-[#0f1117] font-sans text-[#f4f4f5] my-auto mx-auto px-2'>
          <Container className='border border-[#27272a] rounded-lg my-10 mx-auto p-8 w-[465px] bg-[#18181b] shadow-2xl'>
            <Text className='text-2xl font-black text-white tracking-tight mb-4'>
              Refund processed.
            </Text>

            <Text className='text-[#a1a1aa] text-base leading-relaxed mb-2'>
              {userName},
            </Text>
            <Text className='text-[#a1a1aa] text-sm mb-4'>
              Order #{orderId}
            </Text>

            <Text className='text-[#a1a1aa] text-sm mb-4'>
              Your order has been marked as refunded. The refund has been
              credited to your original payment method. Thank you for
              transacting with Pedie Tech.
            </Text>

            <Text className='text-[#71717a] text-xs mt-8 pb-4 border-b border-[#27272a]'>
              By order of,
              <br />
              The Pedie Tech Team.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}

export default RefundConfirmationEmail
