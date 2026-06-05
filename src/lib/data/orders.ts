import type { Database, Json } from '@app-types/database'
import type { ShippingAddress } from '@app-types/order'
import { createAdminClient } from '@lib/supabase/admin'
import { createClient } from '@lib/supabase/server'

type OrderStatus = Database['public']['Enums']['order_status']
type OrderUpdate = Database['public']['Tables']['orders']['Update']

export interface CreateOrderInput {
  userId: string
  items: Array<{ listing_sku: string; quantity: number }>
  shippingAddress: ShippingAddress
  paymentMethod: 'mpesa' | 'paypal'
  notes?: string
}

export async function createOrder(input: CreateOrderInput) {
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
    throw new Error(`Failed to create order: ${error?.message}`)
  }

  const { data: order, error: fetchError } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single()

  if (fetchError || !order) {
    throw new Error(`Failed to fetch created order: ${fetchError?.message}`)
  }

  return order
}

export async function getOrderById(orderId: string) {
  const supabase = createAdminClient()

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single()

  if (error || !order) return null

  const { data: items, error: itemsError } = await supabase
    .from('order_items')
    .select('*')
    .eq('order_id', orderId)

  if (itemsError) console.error('Error fetching order items:', itemsError)

  return { ...order, items: items || [] }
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

export async function getOrderByPaymentRef(paymentRef: string) {
  const supabase = createAdminClient()
  const { data: trx, error: trxError } = await supabase
    .from('transactions')
    .select('order_id')
    .eq('checkout_request_id', paymentRef)
    .single()

  if (trxError || !trx) return null

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', trx.order_id)
    .single()
  if (error || !order) return null
  return order
}

export interface OrderWithItemsAndMedia {
  id: string
  user_id: string
  status: Database['public']['Enums']['order_status']
  payment_method: Database['public']['Enums']['payment_method'] | null
  notes: string | null
  subtotal_kes: number
  total_kes: number
  shipping_fee_kes: number | null
  deposit_amount_kes: number | null
  balance_due_kes: number | null
  shipping_address: Json
  shipping_zone_id: string | null
  tracking_info: Json | null
  created_at: string | null
  updated_at: string | null
  order_items: Array<{
    id: string
    listing_sku: string | null
    product_name: string
    quantity: number
    unit_price_kes: number
    deposit_kes: number
    listing: {
      sku: string
      images: string[] | null
      product: {
        name: string
        image: string | null
      } | null
    } | null
  }>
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
  return (data as unknown as OrderWithItemsAndMedia[]) || []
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
