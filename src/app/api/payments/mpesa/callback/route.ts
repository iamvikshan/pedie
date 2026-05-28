import { getOrderByPaymentRef, updateOrderStatus } from '@data/orders'
import { sendPaymentConfirmation } from '@lib/email/send'
import type { STKCallback } from '@lib/payments/mpesa'
import { parseCallback } from '@lib/payments/mpesa'
import { createAdminClient } from '@lib/supabase/admin'
import { NextResponse } from 'next/server'

const TERMINAL_STATES = new Set(['confirmed', 'delivered', 'cancelled'])

const SAFARICOM_IP_RANGES = ['196.201.214.', '196.201.212.', '196.201.213.']

export async function POST(request: Request) {
  const clientIp =
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-vercel-forwarded-for')?.trim() ||
    (() => {
      const forwarded = request.headers.get('x-forwarded-for')
      if (!forwarded) return ''
      const parts = forwarded.split(',')
      return parts[parts.length - 1]?.trim() ?? ''
    })()

  if (process.env.DARAJA_ENV === 'production') {
    const isAllowed = SAFARICOM_IP_RANGES.some(prefix =>
      clientIp.startsWith(prefix)
    )
    if (!isAllowed) {
      console.warn(`M-Pesa callback: rejected IP ${clientIp}`)
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' })
    }
  }

  const expectedSecret = process.env.MPESA_CALLBACK_SECRET
  if (expectedSecret) {
    const providedSecret = request.headers.get('x-callback-secret')
    if (providedSecret !== expectedSecret) {
      console.warn('M-Pesa callback: invalid or missing secret')
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' })
    }
  }

  try {
    const body = (await request.json()) as STKCallback
    const result = parseCallback(body)
    const supabase = createAdminClient()

    const order = await getOrderByPaymentRef(result.checkoutRequestId)
    if (!order) {
      console.warn(
        'M-Pesa callback: no order found for CheckoutRequestID',
        result.checkoutRequestId
      )
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' })
    }

    if (TERMINAL_STATES.has(order.status ?? '')) {
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' })
    }

    if (result.success) {
      // V2.1: 1. Update the order status (without the receipt number)
      await updateOrderStatus(order.id, 'confirmed')

      // V2.1: 2. Update the transactions ledger with the receipt number
      await supabase
        .from('transactions')
        .update({
          receipt_number: result.mpesaReceiptNumber,
          status: 'completed',
          updated_at: new Date().toISOString(),
        })
        .eq('checkout_request_id', result.checkoutRequestId)

      // Fire-and-forget email notification
      void (async () => {
        try {
          const { data: userData } = await supabase.auth.admin.getUserById(
            order.user_id
          )
          if (userData?.user?.email) {
            await sendPaymentConfirmation(userData.user.email, {
              userName:
                userData.user.user_metadata?.first_name &&
                userData.user.user_metadata?.last_name
                  ? `${userData.user.user_metadata.first_name} ${userData.user.user_metadata.last_name}`
                  : userData.user.user_metadata?.full_name || 'Customer',
              orderId: order.id,
              amount: order.deposit_amount_kes ?? 0,
              paymentMethod: 'mpesa',
              receiptNumber: result.mpesaReceiptNumber ?? 'N/A',
            })
          }
        } catch (err) {
          console.error(
            'Failed to send M-Pesa payment confirmation email:',
            err
          )
        }
      })()
    } else {
      if (order.status !== 'confirmed') {
        await updateOrderStatus(order.id, 'cancelled')
        // V2.1: Mark transaction as failed
        await supabase
          .from('transactions')
          .update({
            status: 'failed',
            updated_at: new Date().toISOString(),
          })
          .eq('checkout_request_id', result.checkoutRequestId)
      }
      console.warn('M-Pesa payment failed:', result.resultDesc)
    }

    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' })
  } catch (error) {
    console.error('Callback error:', error)
    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' })
  }
}
