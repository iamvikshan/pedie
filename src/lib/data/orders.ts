import { z } from 'zod'
import type { Database, Json } from '@app-types/database'
import type { ShippingAddress } from '@app-types/order'
import { createAdminClient } from '@lib/supabase/admin'
import { createClient } from '@lib/supabase/server'
import {
  orderRowSchema,
  orderItemRowSchema,
  orderWithItemsAndMediaSchema,
} from '../../../types/schemas'

type OrderStatus = Database['public']['Enums']['order_status']
type OrderUpdate = Database['public']['Tables']['orders']['Update']

export type CreateOrderInput = {
  userId: string
  items: { listing_sku: string; quantity: number }[]
  shippingAddress: ShippingAddress
  paymentMethod: 'mpesa' | 'paypal'
  notes?: string
}

export type OrderWithItemsAndMedia = z.infer<
  typeof orderWithItemsAndMediaSchema
>

export async function createOrder(
  input: CreateOrderInput
): Promise<z.infer<typeof orderRowSchema>> {
  const supabase = await createClient()

  const payload = {
    user_id: input.userId,
    items: input.items,
    shipping_address: input.shippingAddress as unknown as Json,
    payment_method: input.paymentMethod,
    notes: input.notes ?? null,
  }

  const { data: orderId, error } = await supabase.rpc(
    'process_checkout_transaction',
    { payload }
  )

  if (error || !orderId) {
    throw new Error(
      `Failed to create order: ${error?.message ?? 'Unknown error'}`
    )
  }

  const { data: order, error: fetchError } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single()

  if (fetchError) {
    throw new Error(`Failed to fetch created order: ${fetchError.message}`)
  }

  const parsed = orderRowSchema.safeParse(order)
  if (!parsed.success) {
    console.error('Validation error in createOrder:', parsed.error)
    throw new Error(`Order validation failed: ${parsed.error.message}`)
  }
  return parsed.data
}

export async function getOrderById(orderId: string): Promise<
  | (z.infer<typeof orderRowSchema> & {
      items: z.infer<typeof orderItemRowSchema>[]
    })
  | null
> {
  const supabase = createAdminClient()

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single()

  if (error || !(order as unknown)) return null

  const { data: items, error: itemsError } = await supabase
    .from('order_items')
    .select('*')
    .eq('order_id', orderId)

  if (itemsError) console.error('Error fetching order items:', itemsError)

  const rawResult = { ...order, items: items ?? [] }
  try {
    const parsedOrder = orderRowSchema.parse(order)
    const parsedItems = z.array(orderItemRowSchema).parse(items ?? [])
    return { ...parsedOrder, items: parsedItems }
  } catch (err) {
    console.error('Validation error in getOrderById:', err)
    return rawResult as z.infer<typeof orderRowSchema> & {
      items: z.infer<typeof orderItemRowSchema>[]
    }
  }
}

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  const supabase = createAdminClient()
  const updates: OrderUpdate = { status, updated_at: new Date().toISOString() }

  const { error } = await supabase
    .from('orders')
    .update(updates)
    .eq('id', orderId)
  if (error) throw new Error(`Failed to update order: ${error.message}`)
}

export async function getOrderByPaymentRef(
  paymentRef: string
): Promise<z.infer<typeof orderRowSchema> | null> {
  const supabase = createAdminClient()
  const { data: trx, error: trxError } = await supabase
    .from('transactions')
    .select('order_id')
    .eq('checkout_request_id', paymentRef)
    .single()

  if (trxError || !(trx as unknown)) return null

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', trx.order_id)
    .single()
  if (error || !(order as unknown)) return null

  try {
    return orderRowSchema.parse(order)
  } catch (err) {
    console.error('Validation error in getOrderByPaymentRef:', err)
    return order as z.infer<typeof orderRowSchema>
  }
}

export async function getOrdersByUser(
  userId: string
): Promise<OrderWithItemsAndMedia[]> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('orders')
    .select(
      `
      *,
      order_items (
        id,
        listing_sku,
        product_name,
        quantity,
        unit_price_kes,
        deposit_kes,
        listing:listings (
          sku,
          images,
          product:products (
            name,
            image
          )
        )
      )
    `
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw new Error(`Failed to fetch orders: ${error.message}`)

  try {
    return z.array(orderWithItemsAndMediaSchema).parse(data)
  } catch (err) {
    console.error('Validation error in getOrdersByUser:', err)
    return data as OrderWithItemsAndMedia[]
  }
}

export async function getTransactionForOrder(orderId: string) {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('transactions')
    .select('checkout_request_id, receipt_number')
    .eq('order_id', orderId)
    .maybeSingle() // Use maybeSingle to avoid errors if the transaction hasn't been created yet

  if (error) {
    console.error('Error fetching transaction for order:', error)
    return null
  }

  return data
}
