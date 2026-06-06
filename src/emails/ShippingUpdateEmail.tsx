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

interface ShippingUpdateProps {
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
    <Html>
      <Head />
      <Preview>Your asset is in transit.</Preview>
      <Tailwind>
        <Body className='bg-[#0f1117] font-sans text-[#f4f4f5] my-auto mx-auto px-2'>
          <Container className='border border-[#27272a] rounded-lg my-10 mx-auto p-8 w-[465px] bg-[#18181b] shadow-2xl'>
            <Text className='text-2xl font-black text-white tracking-tight mb-4'>
              Your asset is in transit.
            </Text>

            <Text className='text-[#a1a1aa] text-base leading-relaxed mb-2'>
              {userName},
            </Text>
            <Text className='text-[#a1a1aa] text-sm mb-4'>
              Order #{orderId}
            </Text>

            {trackingInfo ? (
              <div className='bg-[#0b0c0f] p-4 rounded-md mb-4'>
                <Text className='text-[#a1a1aa] text-xs'>Tracking</Text>
                <Text className='text-white text-sm font-mono'>
                  {trackingInfo}
                </Text>
                {carrier ? (
                  <Text className='text-[#a1a1aa] text-xs mt-2'>
                    Carrier: {carrier}
                  </Text>
                ) : null}
              </div>
            ) : (
              <Text className='text-[#a1a1aa] text-sm mb-4'>
                Tracking information is not yet available. You will receive an
                update when the carrier provides details.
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

export default ShippingUpdateEmail
