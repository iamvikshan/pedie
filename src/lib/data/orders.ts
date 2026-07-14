import { createClient } from "@lib/supabase/server"

import {
  publicOrderItemsRowSchema,
  publicOrdersRowSchema,
  publicPostalAddressesRowSchema,
  publicProfilesRowSchema,
  publicVwActiveOrderTotalsRowSchema,
  publicVwStorefrontActiveOrderItemsRowSchema,
  publicOffersRowSchema,
  publicProductsRowSchema,
  publicProductVariantsRowSchema,
} from "@schemas/supazod"
import { z } from "zod"

export type ActiveOrderTotals = z.infer<
  typeof publicVwActiveOrderTotalsRowSchema
>

export async function getActiveOrder(orderId: string): Promise<{
  order: z.infer<typeof publicOrdersRowSchema>
  items: z.infer<typeof publicVwStorefrontActiveOrderItemsRowSchema>[]
  totals: ActiveOrderTotals
} | null> {
  const supabase = await createClient()

  const [orderRes, itemsRes, totalsRes] = await Promise.all([
    supabase.from("orders").select("*").eq("id", orderId).single(),
    supabase
      .from("vw_storefront_active_order_items")
      .select("*")
      .eq("order_id", orderId),
    supabase
      .from("vw_active_order_totals")
      .select("*")
      .eq("order_id", orderId)
      .single(),
  ])

  if (orderRes.error || itemsRes.error || totalsRes.error) {
    console.error("Error fetching active order data:", {
      orderError: orderRes.error,
      itemsError: itemsRes.error,
      totalsError: totalsRes.error,
    })
    return null
  }

  try {
    return {
      order: publicOrdersRowSchema.parse(orderRes.data),
      items: z
        .array(publicVwStorefrontActiveOrderItemsRowSchema)
        .parse(itemsRes.data),
      totals: publicVwActiveOrderTotalsRowSchema.parse(totalsRes.data),
    }
  } catch (err) {
    console.error("Schema validation error inside getActiveOrder:", err)
    return null
  }
}

export async function getActiveOrderBySessionId(sessionId: string): Promise<{
  order: z.infer<typeof publicOrdersRowSchema>
  items: z.infer<typeof publicVwStorefrontActiveOrderItemsRowSchema>[]
  totals: ActiveOrderTotals
} | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("orders")
    .select("id")
    .eq("sid", sessionId)
    .in("status", ["draft", "payment_due"])
    .order("created_at", { ascending: false })
    .limit(1)

  const firstOrder = data?.[0]

  if (error || !firstOrder) {
    return null
  }

  return getActiveOrder(firstOrder.id)
}

export async function getActiveOrderByUserId(userId: string): Promise<{
  order: z.infer<typeof publicOrdersRowSchema>
  items: z.infer<typeof publicVwStorefrontActiveOrderItemsRowSchema>[]
  totals: ActiveOrderTotals
} | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("orders")
    .select("id")
    .eq("user_id", userId)
    .in("status", ["draft", "payment_due"])
    .order("created_at", { ascending: false })
    .limit(1)

  const firstOrder = data?.[0]

  if (error || !firstOrder) {
    return null
  }

  return getActiveOrder(firstOrder.id)
}

/** Get historical or pending order by ID for the storefront/checkout */
export async function getOrderById(orderId: string) {
  const supabase = await createClient()

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .single()

  if (orderError) return null

  const { data: items, error: itemsError } = await supabase
    .from("order_items")
    .select(`
      *,
      offer:offers (
        *,
        product:product_variants (
          *,
          product:products (*)
        )
      )
    `)
    .eq("order_id", orderId)

  if (itemsError) {
    console.error("Error fetching order items:", itemsError)
  }

  const hydratedOrderItemSchema = publicOrderItemsRowSchema.extend({
    offer: publicOffersRowSchema
      .pick({
        sku: true,
        offer_type: true,
      })
      .extend({
        product: publicProductVariantsRowSchema
          .pick({
            storage: true,
            color: true,
          })
          .extend({
            product: publicProductsRowSchema.pick({
              name: true,
            }),
          }),
      })
      .nullable(),
  })

  let parsedItems
  try {
    parsedItems = z.array(hydratedOrderItemSchema).parse(items ?? [])
  } catch (e) {
    console.error("Order item schema mismatch:", e)
    return null
  }

  const formattedItems = parsedItems.map(item => {
    const offer = item.offer
    const productName = offer?.product.product.name
      ? `${offer.product.product.name} (${offer.product.storage} • ${offer.product.color})`
      : "Unknown Product"
    const isPreorder = offer?.offer_type === "preorder"
    const price = item.unit_price
    const depositAmount = isPreorder
      ? Math.round(price * (price >= 70000 ? 0.1 : 0.05)) * item.quantity
      : 0

    return {
      id: item.id,
      product_name: productName,
      listing_sku: offer?.sku ?? "N/A",
      unit_price: price,
      deposit_amount: depositAmount,
    }
  })

  const subtotal_amount = order.subtotal_amount
  const shipping_amount = order.shipping_amount
  const total_amount = order.total_amount
  const deposit_amount = order.deposit_amount
  const balance_due = total_amount - deposit_amount

  return {
    id: order.id,
    user_id: order.user_id,
    status: order.status,
    created_at: order.created_at,
    payment_method: order.payment_method,
    subtotal_amount,
    shipping_amount,
    total_amount,
    deposit_amount,
    balance_due,
    shipping_address: order.shipping_address,
    items: formattedItems,
  }
}

/** List all orders for a specific user */
export async function getOrdersByUser(userId: string) {
  const supabase = await createClient()

  const { data: orders, error } = await supabase
    .from("orders")
    .select("*")
    .eq("user_id", userId)
    .neq("status", "draft")
    .order("created_at", { ascending: false })

  if (error) return []

  return orders.map(order => ({
    id: order.id,
    status: order.status,
    payment_method: order.payment_method,
    total_amount: order.total_amount,
    created_at: order.created_at,
  }))
}

/** Find order by gateway checkout or transaction reference */
export async function getOrderByPaymentRef(paymentRef: string) {
  const supabase = await createClient()

  const { data: order, error } = await supabase
    .from("orders")
    .select("*")
    .eq("gateway_transaction_id", paymentRef)
    .single()

  if (error) return null

  const subtotal_amount = order.subtotal_amount
  const shipping_amount = order.shipping_amount
  const total_amount = order.total_amount
  const deposit_amount = order.deposit_amount
  const balance_due = total_amount - deposit_amount

  return {
    id: order.id,
    user_id: order.user_id,
    status: order.status,
    created_at: order.created_at,
    payment_method: order.payment_method,
    subtotal_amount,
    shipping_amount,
    total_amount,
    deposit_amount,
    balance_due,
    shipping_address: order.shipping_address,
    gateway_transaction_id: order.gateway_transaction_id,
  }
}

/** Stub for transaction helper to maintain compatibilities */
export async function getTransactionForOrder(orderId: string) {
  const supabase = await createClient()

  const { data: order, error } = await supabase
    .from("orders")
    .select("gateway_transaction_id")
    .eq("id", orderId)
    .single()

  if (error || !order.gateway_transaction_id) {
    return null
  }

  return {
    checkout_request_id: order.gateway_transaction_id,
    receipt_number: order.gateway_transaction_id,
  }
}

export type CheckoutPrefillData = {
  profile: {
    email: string
    phone: string
    first_name: string
    last_name: string
  } | null
  defaultAddress: z.infer<typeof publicPostalAddressesRowSchema> | null
}

export async function getCheckoutPrefillData(
  userId: string,
): Promise<CheckoutPrefillData> {
  const supabase = await createClient()

  const [profileRes, addressRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("email, phone, first_name, last_name")
      .eq("id", userId)
      .single(),
    supabase
      .from("postal_addresses")
      .select("*")
      .eq("user_id", userId)
      .eq("is_default", true)
      .maybeSingle(),
  ])

  let profile = null
  if (profileRes.data) {
    const profileSchema = z.object({
      email: z.string().nullable(),
      phone: z.string().nullable(),
      first_name: z.string().nullable(),
      last_name: z.string().nullable(),
    })
    const parsedProfile = profileSchema.safeParse(profileRes.data)
    if (parsedProfile.success) {
      profile = {
        email: parsedProfile.data.email ?? "",
        phone: parsedProfile.data.phone ?? "",
        first_name: parsedProfile.data.first_name ?? "",
        last_name: parsedProfile.data.last_name ?? "",
      }
    }
  }

  let defaultAddress = null
  if (addressRes.data) {
    try {
      defaultAddress = publicPostalAddressesRowSchema.parse(addressRes.data)
    } catch (err) {
      console.error("Schema validation error on defaultAddress prefill:", err)
    }
  }

  return {
    profile,
    defaultAddress,
  }
}

// --------------------------------================-----------------------------
// Wave 1 Step 5: JSON Airlock & Active Order RPC Schemas and Fetchers
// --------------------------------================-----------------------------

const activeOrderRpcResultSchema = z.object({
  order_id: z.uuid(),
  status: z.string(),
  is_new: z.boolean(),
})

export const orderReceiptAddressSchema = publicPostalAddressesRowSchema
  .pick({
    estate_or_suburb: true,
    building_name: true,
    landmark: true,
    city_or_town: true,
    county: true,
  })
  .partial()
  .extend({
    recipientName: publicPostalAddressesRowSchema.shape.recipient_name
      .nullable()
      .optional(),
    recipientPhone: publicPostalAddressesRowSchema.shape.recipient_phone
      .nullable()
      .optional(),
    recipient_name: publicPostalAddressesRowSchema.shape.recipient_name
      .nullable()
      .optional(),
    recipient_phone: publicPostalAddressesRowSchema.shape.recipient_phone
      .nullable()
      .optional(),
  })

export const orderReceiptCustomerSchema = publicProfilesRowSchema
  .pick({
    id: true,
    email: true,
    first_name: true,
    last_name: true,
    phone: true,
    avatar_url: true,
  })
  .partial()
  .extend({
    email: publicProfilesRowSchema.shape.email.nullable().optional(),
    first_name: publicProfilesRowSchema.shape.first_name.nullable().optional(),
    last_name: publicProfilesRowSchema.shape.last_name.nullable().optional(),
  })

export const orderReceiptItemSchema = publicOrderItemsRowSchema
  .pick({
    id: true,
    offer_id: true,
  })
  .extend({
    order_quantity: publicOrderItemsRowSchema.shape.quantity,
    unit_price: publicOrderItemsRowSchema.shape.unit_price,
    total_price: publicOrderItemsRowSchema.shape.total_price,
    product_name: z.string().nullable().optional(),
    offer_images: z.array(z.string()).optional(),
    sku: z.string().optional(),
  })

export const orderReceiptSchema = publicOrdersRowSchema
  .pick({
    id: true,
    order_number: true,
    discount_code: true,
    status: true,
    created_at: true,
    updated_at: true,
  })
  .extend({
    shipping_address: orderReceiptAddressSchema.nullable().optional(),
    billing_address: orderReceiptAddressSchema.nullable().optional(),
    subtotal: publicOrdersRowSchema.shape.subtotal_amount,
    shipping_cost: publicOrdersRowSchema.shape.shipping_amount,
    discount_value: publicOrdersRowSchema.shape.discount_amount,
    total_due: publicOrdersRowSchema.shape.total_amount,
    customer: orderReceiptCustomerSchema,
    items: z.array(orderReceiptItemSchema),
  })

export type OrderReceipt = z.infer<typeof orderReceiptSchema>

export async function getOrCreateActiveOrder(
  userId?: string,
  sessionId?: string,
): Promise<{ order_id: string; status: string; is_new: boolean } | null> {
  if (!userId && !sessionId) {
    return null
  }

  const supabase = await createClient()
  const rpcArgs: { p_user_id?: string; p_session_id?: string } = {}
  if (userId) rpcArgs.p_user_id = userId
  if (sessionId) rpcArgs.p_session_id = sessionId

  const { data, error } = await supabase.rpc(
    "get_or_create_active_order",
    rpcArgs,
  )

  if (error || !data) {
    console.error("Error calling get_or_create_active_order RPC:", error)
    return null
  }

  const parsed = activeOrderRpcResultSchema.safeParse(data)
  if (!parsed.success) {
    console.error(
      "Schema validation error on get_or_create_active_order return:",
      parsed.error,
    )
    return null
  }

  return parsed.data
}

export async function getConfirmedOrder(
  orderId: string,
): Promise<OrderReceipt | null> {
  const uuidValidation = z.uuid().safeParse(orderId)
  if (!uuidValidation.success) {
    return null
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc("get_order_receipt_json", {
    p_order_id: uuidValidation.data,
  })

  if (error || !data) {
    console.error("Error calling get_order_receipt_json RPC:", error)
    return null
  }

  const parsed = orderReceiptSchema.safeParse(data)
  if (!parsed.success) {
    console.error(
      "Schema validation error on get_order_receipt_json:",
      parsed.error,
    )
    return null
  }

  return parsed.data
}

export async function getOrderSeoJsonLd(
  orderId: string,
): Promise<Record<string, unknown> | null> {
  const uuidValidation = z.uuid().safeParse(orderId)
  if (!uuidValidation.success) {
    return null
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_order_seo_jsonld")
    .select("jsonld")
    .eq("order_id", uuidValidation.data)
    .maybeSingle()

  if (error) {
    console.error("Error fetching order SEO JSON-LD:", error)
    return null
  }

  if (!data) {
    return null
  }

  return data.jsonld as Record<string, unknown>
}
