import { formatPrice } from "@/lib/format"
import type { PaymentAccountAction } from "@lib/email/send"
import React from "react"
import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Preview,
  Tailwind,
  Text,
} from "react-email"

type PaymentConfirmationProps = {
  userName: string
  orderId: string
  amount: number
  paymentMethod: string
  receiptNumber: string
  accountAction?: PaymentAccountAction | undefined
}

export const PaymentConfirmationEmail: React.FC<PaymentConfirmationProps> = ({
  userName,
  orderId,
  amount,
  paymentMethod,
  receiptNumber,
  accountAction,
}) => {
  return (
    <Html>
      <Head />
      <Preview>Funds cleared. Transaction verified.</Preview>
      <Tailwind>
        <Body className='bg-[#0f1117] font-sans text-[#f4f4f5] my-auto mx-auto px-2'>
          <Container className='border border-[#27272a] rounded-lg my-10 mx-auto p-8 w-[465px] bg-[#18181b] shadow-2xl'>
            <Text className='text-2xl font-black text-white tracking-tight mb-4'>
              Funds cleared. Transaction verified.
            </Text>

            <Text className='text-[#a1a1aa] text-base leading-relaxed mb-2'>
              {userName},
            </Text>
            <Text className='text-[#a1a1aa] text-sm mb-4'>
              Order #{orderId}
            </Text>

            <div className='bg-[#0b0c0f] p-4 rounded-md mb-4'>
              <Text className='text-[#a1a1aa] text-xs'>Amount</Text>
              <Text className='text-white text-lg font-bold'>
                {formatPrice(amount)}
              </Text>
            </div>

            <div className='bg-[#0b0c0f] p-3 rounded-md mb-4'>
              <Text className='text-[#a1a1aa] text-xs'>Payment method</Text>
              <Text className='text-white text-sm font-bold'>
                {paymentMethod.toUpperCase()}
              </Text>
              <Text className='text-[#a1a1aa] text-xs mt-2'>Receipt</Text>
              <Text className='text-white text-sm font-mono'>
                {receiptNumber}
              </Text>
            </div>

            {accountAction && (
              <div className='border border-[#27272a] rounded-md p-4 mt-6'>
                <Text className='text-white text-sm font-bold m-0'>
                  Keep this order with you
                </Text>
                <Text className='text-[#a1a1aa] text-sm leading-relaxed'>
                  {accountAction.description}
                </Text>
                <Button
                  href={accountAction.url}
                  className='bg-[#f5b800] text-[#111827] rounded-full px-5 py-3 text-sm font-bold'
                >
                  {accountAction.label}
                </Button>
              </div>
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

export default PaymentConfirmationEmail
