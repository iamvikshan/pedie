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
  totalAmount?: number | undefined
  balanceDue?: number | undefined
  isPreorder?: boolean | undefined
  paymentMethod: string
  receiptNumber: string
  accountAction?: PaymentAccountAction | undefined
}

export const PaymentConfirmationEmail: React.FC<PaymentConfirmationProps> = ({
  userName,
  orderId,
  amount,
  totalAmount,
  balanceDue,
  isPreorder = false,
  paymentMethod,
  receiptNumber,
  accountAction,
}) => {
  return (
    <Html>
      <Tailwind>
        <Head />
        <Preview>
          {isPreorder
            ? "Preorder deposit cleared. Transaction verified."
            : "Payment cleared. Transaction verified."}
        </Preview>
        <Body className='bg-[#090a0f] font-sans text-[#f4f4f5] my-auto mx-auto px-2'>
          <Container className='border border-[#27272a] rounded-2xl my-8 mx-auto p-6 md:p-8 w-[480px] bg-[#12151e] shadow-2xl'>
            {/* Header Badge */}
            <div className='flex items-center gap-2 mb-6'>
              <span className='inline-block w-3 h-3 rounded-full bg-[#facc15]' />
              <Text className='text-xs font-bold text-[#facc15] uppercase tracking-widest m-0'>
                Pedie Tech Official Receipt
              </Text>
            </div>

            <Text className='text-2xl font-black text-white tracking-tight mb-2'>
              {isPreorder
                ? "Preorder Deposit Verified"
                : "Payment Cleared & Verified"}
            </Text>

            <Text className='text-[#a1a1aa] text-sm leading-relaxed mb-6'>
              Hello {userName}, we've processed your transaction for order{" "}
              <strong className='text-white font-mono'>#{orderId}</strong>.
            </Text>

            {/* Financial Summary Card */}
            <div className='bg-[#181c28] border border-[#27272a] rounded-xl p-4 mb-5 space-y-3'>
              {isPreorder && totalAmount != null && (
                <div className='flex justify-between items-center text-xs text-[#a1a1aa] border-b border-[#27272a]/60 pb-2'>
                  <span>Total Order Value</span>
                  <span className='text-white font-bold font-mono'>
                    {formatPrice(totalAmount)}
                  </span>
                </div>
              )}

              <div className='flex justify-between items-center'>
                <span className='text-xs text-[#a1a1aa] font-medium'>
                  {isPreorder ? "Deposit Paid Now" : "Amount Paid"}
                </span>
                <span className='text-lg font-bold text-[#22c55e] font-mono'>
                  {formatPrice(amount)}
                </span>
              </div>

              {isPreorder && balanceDue != null && balanceDue > 0 && (
                <div className='flex justify-between items-center text-xs text-[#facc15] border-t border-[#27272a]/60 pt-2'>
                  <span className='font-bold'>Balance Owed (On Delivery)</span>
                  <span className='font-bold font-mono'>
                    {formatPrice(balanceDue)}
                  </span>
                </div>
              )}
            </div>

            {/* Payment Details */}
            <div className='bg-[#181c28]/60 border border-[#27272a]/60 rounded-xl p-4 mb-6 space-y-2 text-xs'>
              <div className='flex justify-between text-[#a1a1aa]'>
                <span>Payment Method:</span>
                <strong className='text-white uppercase font-mono'>
                  {paymentMethod}
                </strong>
              </div>
              <div className='flex justify-between text-[#a1a1aa]'>
                <span>Transaction Ref:</span>
                <strong className='text-white font-mono'>
                  {receiptNumber}
                </strong>
              </div>
            </div>

            {/* Optional Guest Account Callout */}
            {accountAction && (
              <div className='bg-[#181c28] border border-[#facc15]/30 rounded-xl p-5 mb-6 text-center space-y-3'>
                <Text className='text-white text-sm font-bold m-0'>
                  Track & Manage Your Purchase
                </Text>
                <Text className='text-[#a1a1aa] text-xs leading-relaxed m-0'>
                  {accountAction.description}
                </Text>
                <Button
                  href={accountAction.url}
                  className='bg-[#facc15] text-[#090a0f] rounded-full px-6 py-2.5 text-xs font-bold inline-block hover:opacity-90 transition-opacity'
                >
                  {accountAction.label}
                </Button>
              </div>
            )}

            {/* Footer */}
            <Text className='text-[#71717a] text-xs mt-6 pt-4 border-t border-[#27272a] text-center leading-normal'>
              Pedie Tech — Refurbished Electronics, Engineered Right.
              <br />
              Questions? Contact{" "}
              <span className='text-[#facc15]'>support@pedie.tech</span>
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}

export default PaymentConfirmationEmail
