import { createAdminClient } from '../src/lib/supabase/admin'

async function seedOrder() {
  console.log('Starting seed test order operation...')
  const supabase = createAdminClient()

  // 1. Query public.listings to find at least one valid, active SKU
  const { data: listing, error: listingError } = await supabase
    .from('listings')
    .select('sku, effective_price_kes, listing_type, product:products(name)')
    .eq('status', 'active')
    .limit(1)
    .maybeSingle()

  if (listingError) {
    console.error('Error fetching active listing:', listingError.message)
    process.exit(1)
  }

  if (!listing) {
    console.warn(
      'Conflict: No active listings found in the database. Aborting order seeding.'
    )
    process.exit(0)
  }

  console.log(
    `Found active listing SKU: ${listing.sku} (Price: KES ${listing.effective_price_kes})`
  )

  const userId = '70823f42-dcac-4cd5-a4c8-947513f6bf31'

  // 2. Create a dummy order in public.orders
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      user_id: userId,
      status: 'delivered',
      payment_method: 'mpesa',
      notes: 'Test seeded order for Bento Dashboard verification',
      subtotal_kes: listing.effective_price_kes,
      total_kes: listing.effective_price_kes,
      shipping_fee_kes: 0,
      deposit_amount_kes: 0,
      balance_due_kes: listing.effective_price_kes,
      shipping_address: {
        street: '123 Pedie Avenue',
        city: 'Nairobi',
        county: 'Nairobi',
        country: 'Kenya',
      },
    })
    .select()
    .single()

  if (orderError) {
    console.error('Failed to insert order:', orderError.message)
    process.exit(1)
  }

  console.log(`Seeded Order ID: ${order.id}`)

  const productName =
    (listing.product as unknown as { name: string } | null)?.name ||
    'Seeded Product'

  // 3. Create corresponding rows in public.order_items
  const { error: itemError } = await supabase.from('order_items').insert({
    order_id: order.id,
    listing_sku: listing.sku,
    product_name: productName,
    quantity: 1,
    unit_price_kes: listing.effective_price_kes,
    deposit_kes: 0,
  })

  if (itemError) {
    console.error(
      'Failed to insert order item, rolling back order...',
      itemError.message
    )
    await supabase.from('orders').delete().eq('id', order.id)
    process.exit(1)
  }

  console.log(
    'Successfully seeded order items. Database mirroring test complete!'
  )
}

seedOrder().catch(err => {
  console.error('Fatal seeding error:', err)
  process.exit(1)
})
