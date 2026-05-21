import type { Database, Json } from '@app-types/database'
import type { ShippingAddress } from '@app-types/order'
import { calculateDeposit } from '@/lib/pricing'
import { createAdminClient } from '@lib/supabase/admin'

const SHIPPING_FEE_KES = 0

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
  const supabase = createAdminClient()

  const listingSkus = input.items.map(i => i.listing_sku)
  const { data: listings, error: listingError } = await supabase
    .from('listings')
    .select(
      'sku, effective_price_kes, listing_type, product:products!inner(name)'
    )
    .in('sku', listingSkus)

  if (listingError)
    throw new Error(`Failed to fetch listings: ${listingError.message}`)

  if (!listings || listings.length !== listingSkus.length) {
    const found = new Set(listings?.map(l => l.sku) ?? [])
    const missing = listingSkus.filter(sku => !found.has(sku))
    throw new Error(`Listings not found: ${missing.join(', ')}`)
  }

  const listingMap = new Map(listings.map(l => [l.sku, l]))

  const resolvedItems = input.items.map(item => {
    const listing = listingMap.get(item.listing_sku)!
    const unitPrice = listing.effective_price_kes ?? 0
    // Calculate the immutable snapshot for this specific item
    const itemDeposit =
      listing.listing_type === 'preorder' ? calculateDeposit(unitPrice) : 0
    const productName = (listing.product as unknown as { name: string }).name

    return {
      listing_sku: item.listing_sku,
      quantity: item.quantity,
      unit_price_kes: unitPrice,
      deposit_kes: itemDeposit,
      product_name: productName,
    }
  })

  const subtotal = resolvedItems.reduce(
    (sum, i) => sum + i.unit_price_kes * i.quantity,
    0
  )
  const depositTotal = resolvedItems.reduce(
    (sum, i) => sum + i.deposit_kes * i.quantity,
    0
  )
  const total = subtotal + SHIPPING_FEE_KES
  const balanceDue = total - depositTotal

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      user_id: input.userId,
      subtotal_kes: subtotal,
      total_kes: total,
      deposit_amount_kes: depositTotal,
      balance_due_kes: balanceDue,
      shipping_fee_kes: SHIPPING_FEE_KES,
      shipping_address: input.shippingAddress as unknown as Json,
      payment_method: input.paymentMethod,
      notes: input.notes ?? null,
      status: 'pending',
    })
    .select()
    .single()

  if (orderError || !order) {
    throw new Error(`Failed to create order: ${orderError?.message}`)
  }

  const itemsToInsert = resolvedItems.map(item => ({
    order_id: order.id,
    listing_sku: item.listing_sku,
    product_name: item.product_name,
    quantity: item.quantity,
    unit_price_kes: item.unit_price_kes,
    // Inserting the immutable snapshot!
    deposit_kes: item.deposit_kes,
  }))

  const { error: itemsError } = await supabase
    .from('order_items')
    .insert(itemsToInsert)

  if (itemsError) {
    console.error('Items insert failed, cleaning up order:', itemsError)
    await supabase.from('orders').delete().eq('id', order.id)
    throw new Error(`Failed to create order items: ${itemsError.message}`)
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

export async function getOrdersByUser(userId: string) {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(`Failed to fetch orders: ${error.message}`)
  return data || []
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
