import React from 'react'
import {
  Html,
  Head,
  Body,
  Container,
  Text,
  Tailwind,
  Preview,
} from '@react-email/components'

interface OrderCancelledProps {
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
    <Html>
      <Head />
      <Preview>Order voided. Your allocation has been released.</Preview>
      <Tailwind>
        <Body className='bg-[#0f1117] font-sans text-[#f4f4f5] my-auto mx-auto px-2'>
          <Container className='border border-[#27272a] rounded-lg my-10 mx-auto p-8 w-[465px] bg-[#18181b] shadow-2xl'>
            <Text className='text-2xl font-black text-white tracking-tight mb-4'>
              Order voided. Your allocation has been released.
            </Text>

            <Text className='text-[#a1a1aa] text-base leading-relaxed mb-2'>
              {userName},
            </Text>
            <Text className='text-[#a1a1aa] text-sm mb-4'>
              Order #{orderId}
            </Text>

            {reason ? (
              <Text className='text-[#a1a1aa] text-sm mb-4'>
                Reason: {reason}
              </Text>
            ) : (
              <Text className='text-[#a1a1aa] text-sm mb-4'>
                No reason provided.
              </Text>
            )}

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

export default OrderCancelledEmail
