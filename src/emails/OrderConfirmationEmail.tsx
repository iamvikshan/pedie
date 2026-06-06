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

interface OrderConfirmationProps {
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
    <Html>
      <Head />
      <Preview>Your hardware is secured.</Preview>
      <Tailwind>
        <Body className='bg-[#0f1117] font-sans text-[#f4f4f5] my-auto mx-auto px-2'>
          <Container className='border border-[#27272a] rounded-lg my-10 mx-auto p-8 w-[465px] bg-[#18181b] shadow-2xl'>
            <Text className='text-2xl font-black text-white tracking-tight mb-4'>
              Your hardware is secured.
            </Text>

            <Text className='text-[#a1a1aa] text-base leading-relaxed mb-2'>
              {userName},
            </Text>
            <Text className='text-[#a1a1aa] text-sm mb-4'>
              Order #{orderId}
            </Text>

            <table
              className='w-full text-sm mb-4'
              style={{
                borderCollapse: 'separate' as const,
                borderSpacing: '0 8px',
              }}
            >
              <tbody>
                {items.map((it, i) => (
                  <tr key={i}>
                    <td style={{ padding: '6px 0' }} className='text-[#a1a1aa]'>
                      {it.name}
                    </td>
                    <td
                      style={{ padding: '6px 0' }}
                      className='text-white text-right font-mono'
                    >
                      KSh {it.price.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <Text className='text-[#a1a1aa] text-sm font-mono text-right mb-6'>
              Total:{' '}
              <span className='text-white font-bold'>
                KSh {total.toLocaleString()}
              </span>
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

export default OrderConfirmationEmail
