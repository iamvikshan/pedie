import { updateOrderStatus } from '@data/orders'
import { getUser } from '@lib/auth'
import { initiateSTKPush } from '@lib/payments/mpesa'
import { createRateLimiter } from '@lib/security/rateLimit'
import { createAdminClient } from '@lib/supabase/admin'
import { NextResponse } from 'next/server'

const rateLimiter = createRateLimiter('mpesa-stkpush', {
  requests: 3,
  window: '1 m',
})

export async function POST(request: Request) {
  try {
    const user = await getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { success } = await rateLimiter.limit(user.id)
    if (!success) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
    }

    const { phone, amount, orderId } = await request.json()

    if (!phone || amount == null || !orderId) {
      return NextResponse.json(
        { error: 'phone, amount, and orderId are required' },
        { status: 400 }
      )
    }

    const result = await initiateSTKPush({ phone, amount, orderId })

    if (!result.CheckoutRequestID) {
      console.error('STK Push response missing CheckoutRequestID', {
        orderId,
        responseCode: result.ResponseCode,
      })
      return NextResponse.json(
        { error: 'STK Push response incomplete' },
        { status: 502 }
      )
    }

    try {
      await updateOrderStatus(orderId, 'pending')

      const supabase = createAdminClient()

      // V2.1 FIX: Added amount_kes and payment_method
      await supabase.from('transactions').insert({
        order_id: orderId,
        checkout_request_id: result.CheckoutRequestID,
        status: 'pending',
        amount_kes: amount,
        payment_method: 'mpesa',
      })
    } catch (persistError) {
      const errorName =
        persistError instanceof Error ? persistError.name : 'UnknownError'
      console.error('Order state persistence failed', {
        orderId,
        checkoutRequestId: result.CheckoutRequestID,
        errorType: errorName,
      })
      return NextResponse.json({
        ...result,
        _warning: 'Payment initiated but order state persistence failed',
      })
    }

    return NextResponse.json(result)
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError'
    console.error('STK Push failed', { errorType: errorName })
    return NextResponse.json({ error: 'STK Push failed' }, { status: 500 })
  }
}
