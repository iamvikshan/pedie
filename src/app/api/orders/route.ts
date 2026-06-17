import { getUser } from '@lib/auth'
import { formatUserName } from '@lib/utils/user'
import type { CreateOrderInput } from '@data/orders'
import type { ShippingAddress } from '@app-types/order'
import { createOrder, getOrderById } from '@data/orders'
import { sendOrderConfirmation } from '@lib/email/send'
import { createRateLimiter } from '@lib/security/rateLimit'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const rateLimiter = createRateLimiter('orders', { requests: 5, window: '1 m' })

const checkoutPayloadSchema = z.object({
  items: z
    .array(
      z.object({
        listing_sku: z.string(),
        quantity: z.number().int().positive(),
      })
    )
    .nonempty(),
  shippingAddress: z.object({
    full_name: z.string().min(1, 'Full name is required'),
    phone: z.string().min(1, 'Phone number is required'),
    street: z.string().min(1, 'Street is required'),
    city: z.string().min(1, 'City is required'),
    county: z.string().min(1, 'County is required'),
    postal_code: z.string().optional(),
    country: z.string().min(1, 'Country is required'),
    notes: z.string().optional(),
  }),
  paymentMethod: z.enum(['mpesa', 'paypal']),
  notes: z.string().optional(),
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

    const body = (await request.json()) as unknown

    let parsed
    try {
      parsed = checkoutPayloadSchema.parse(body)
    } catch (err) {
      if (err instanceof z.ZodError) {
        return NextResponse.json(
          {
            error: err.issues
              .map(issue => `${issue.path.join('.')}: ${issue.message}`)
              .join(', '),
          },
          { status: 400 }
        )
      }
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400 }
      )
    }

    const input: CreateOrderInput = {
      userId: user.id,
      items: parsed.items,
      shippingAddress: parsed.shippingAddress as ShippingAddress,
      paymentMethod: parsed.paymentMethod,
      ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
    }

    const order = await createOrder(input)

    if (user.email) {
      const fullOrder = await getOrderById(order.id)
      const meta = (user.user_metadata ?? {}) as Record<string, unknown>
      const firstName =
        typeof meta.first_name === 'string' ? meta.first_name : null
      const lastName =
        typeof meta.last_name === 'string' ? meta.last_name : null
      const fullName =
        typeof meta.full_name === 'string' ? meta.full_name : null
      const name = typeof meta.name === 'string' ? meta.name : null

      sendOrderConfirmation(user.email, {
        userName: formatUserName(
          firstName,
          lastName,
          fullName ?? name ?? 'Customer'
        ),
        orderId: order.id,
        items: (fullOrder?.items ?? []).map(
          (item: { product_name: string; unit_price_kes: number }) => ({
            name: item.product_name,
            price: item.unit_price_kes,
          })
        ),
        total: order.total_kes,
        depositAmount: order.deposit_amount_kes ?? 0,
        paymentMethod: parsed.paymentMethod,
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
