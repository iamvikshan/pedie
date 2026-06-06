import React from 'react'
import {
  Html,
  Head,
  Body,
  Container,
  Text,
  Button,
  Tailwind,
  Preview,
} from '@react-email/components'

interface WelcomeEmailProps {
  userName: string
}

export const WelcomeEmail: React.FC<WelcomeEmailProps> = ({ userName }) => {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://pedie.tech'
  return (
    <Html>
      <Head />
      <Preview>Your spot in the inner circle is secured.</Preview>
      <Tailwind>
        <Body className='bg-[#0f1117] font-sans text-[#f4f4f5] my-auto mx-auto px-2'>
          <Container className='border border-[#27272a] rounded-lg my-10 mx-auto p-8 w-[465px] bg-[#18181b] shadow-2xl'>
            <Text className='text-2xl font-black text-white tracking-tight mb-6'>
              Access granted.
            </Text>

            <Text className='text-[#a1a1aa] text-base leading-relaxed mb-4'>
              {userName},
            </Text>

            <Text className='text-[#a1a1aa] text-base leading-relaxed mb-4'>
              Most people settle for the standard tier. They buy what they are
              told to buy, at the price they are told to pay.
            </Text>

            <Text className='text-[#a1a1aa] text-base leading-relaxed mb-6'>
              You are here because you expect better. Your account at Pedie Tech
              is now active. We have done the vetting; the hardware is flawless.
              The next move is yours.
            </Text>

            <Button
              className='bg-[#f4f4f5] text-[#0f1117] text-sm font-bold px-6 py-3 rounded-md w-full text-center tracking-wide'
              href={`${baseUrl}/account`}
            >
              ENTER THE VAULT
            </Button>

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

export default WelcomeEmail
