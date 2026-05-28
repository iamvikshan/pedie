import { getUser } from '@lib/auth'
import type { CreateOrderInput } from '@data/orders'
import { createOrder, getOrderById } from '@data/orders'
import { sendOrderConfirmation } from '@lib/email/send'
import { createRateLimiter } from '@lib/security/rateLimit'
import { NextResponse } from 'next/server'

const rateLimiter = createRateLimiter('orders', { requests: 5, window: '1 m' })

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

    const body = await request.json()
    // V2.1: We removed paymentRef from the initial order creation payload
    const { items, shippingAddress, paymentMethod, notes } = body

    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      !shippingAddress ||
      !paymentMethod
    ) {
      return NextResponse.json(
        {
          error:
            'items (non-empty array), shippingAddress, and paymentMethod are required',
        },
        { status: 400 }
      )
    }

    const validItems = items.every(
      (i: unknown) =>
        typeof i === 'object' &&
        i !== null &&
        // V2.1: Validate listing_sku instead of listing_id
        typeof (i as Record<string, unknown>).listing_sku === 'string' &&
        Number.isInteger((i as Record<string, unknown>).quantity) &&
        ((i as Record<string, unknown>).quantity as number) > 0
    )
    if (!validItems) {
      return NextResponse.json(
        {
          error:
            'Each item must have a listing_sku (string) and quantity (positive integer)',
        },
        { status: 400 }
      )
    }

    const input: CreateOrderInput = {
      userId: user.id,
      // V2.1: Map listing_sku
      items: items.map((i: { listing_sku: string; quantity: number }) => ({
        listing_sku: i.listing_sku,
        quantity: i.quantity,
      })),
      shippingAddress,
      paymentMethod,
      notes,
    }

    const order = await createOrder(input)

    if (user.email) {
      const fullOrder = await getOrderById(order.id)
      sendOrderConfirmation(user.email, {
        userName:
          user.user_metadata?.first_name && user.user_metadata?.last_name
            ? `${user.user_metadata.first_name} ${user.user_metadata.last_name}`
            : user.user_metadata?.full_name ||
              user.user_metadata?.name ||
              'Customer',
        orderId: order.id,
        items: (fullOrder?.items ?? []).map(
          (item: { product_name: string; unit_price_kes: number }) => ({
            name: item.product_name,
            price: item.unit_price_kes,
          })
        ),
        total: order.total_kes ?? 0,
        depositAmount: order.deposit_amount_kes ?? 0,
        paymentMethod,
      }).catch(console.error)
    }

    return NextResponse.json(
      { orderId: order.id, status: order.status },
      { status: 201 }
    )
  } catch (error) {
    console.error('Create order error:', error)
    return NextResponse.json(
      { error: 'Failed to create order' },
      { status: 500 }
    )
  }
}
