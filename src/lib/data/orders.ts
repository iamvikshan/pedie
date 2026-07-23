import { Effect, queryEffect, ValidationError } from "@/lib/effect"
import { getSessionId } from "@lib/session"
import { createClient } from "@lib/supabase/server"

import {
  publicOrderItemsRowSchema,
  publicOrdersRowSchema,
  publicPostalAddressesRowSchema,
  publicProfilesRowSchema,
  publicVwBagTotalsRowSchema,
  publicVwStorefrontBagItemsRowSchema,
  publicOffersRowSchema,
  publicProductsRowSchema,
  publicProductVariantsRowSchema,
} from "@schemas/supazod"
import type { PublicOrdersRow } from "@schemas/supazod"
import { z } from "@schemas/supazod"
import { shippingAddressSchema } from "@schemas/checkout"

type OrderDetailItem = {
  id: string
  product_name: string
  listing_sku: string
  unit_price: number
}

// Explicit, strict return type. Composed from the orders origin schema so a
// renamed/removed column is caught by tsgo (a loose inferred type previously
// let dead-field reads slip past the compiler).
type OrderDetail = Pick<
  PublicOrdersRow,
  | "id"
  | "user_id"
  | "sid"
  | "order_number"
  | "contact_email"
  | "status"
  | "created_at"
  | "payment_method"
  | "subtotal_amount"
  | "shipping_amount"
  | "total_amount"
  | "amount_due_now"
  | "balance_due"
  | "shipping_address"
  | "gateway_transaction_id"
  | "gateway_amount"
  | "gateway_currency"
> & { items: OrderDetailItem[] }

type OrderByPaymentRef = Pick<
  PublicOrdersRow,
  | "id"
  | "user_id"
  | "contact_email"
  | "status"
  | "created_at"
  | "payment_method"
  | "subtotal_amount"
  | "shipping_amount"
  | "total_amount"
  | "amount_due_now"
  | "balance_due"
  | "shipping_address"
  | "gateway_transaction_id"
  | "gateway_amount"
  | "gateway_currency"
>

// Shared hydrated order-item shape (offer + variant + product joined).
const hydratedOrderItemSchema = publicOrderItemsRowSchema.extend({
  offer: publicOffersRowSchema
    .pick({ sku: true, offer_type: true })
    .extend({
      product: publicProductVariantsRowSchema
        .pick({ storage: true, color: true })
        .extend({ product: publicProductsRowSchema.pick({ name: true }) }),
    })
    .nullable(),
})

function buildOrderDetailItems(rawItems: unknown): OrderDetailItem[] {
  const parsed = z.array(hydratedOrderItemSchema).parse(rawItems ?? [])
  return parsed.map(item => {
    const offer = item.offer
    const productName = offer?.product.product.name
      ? `${offer.product.product.name} (${offer.product.storage} • ${offer.product.color})`
      : "Unknown Product"
    return {
      id: item.id,
      product_name: productName,
      listing_sku: offer?.sku ?? "N/A",
      unit_price: item.unit_price,
    }
  })
}

export type ActiveOrderTotals = z.infer<typeof publicVwBagTotalsRowSchema>

export async function getActiveOrder(orderId: string): Promise<{
  order: z.infer<typeof publicOrdersRowSchema>
  items: z.infer<typeof publicVwStorefrontBagItemsRowSchema>[]
  totals: ActiveOrderTotals
} | null> {
  const supabase = await createClient()
  return Effect.runPromise(
    Effect.all({
      order: queryEffect<z.infer<typeof publicOrdersRowSchema>>(
        "orders",
        supabase.from("orders").select("*").eq("id", orderId).maybeSingle(),
      ),
      items: queryEffect<z.infer<typeof publicVwStorefrontBagItemsRowSchema>[]>(
        "vw_storefront_bag_items",
        supabase
          .from("vw_storefront_bag_items")
          .select("*")
          .eq("order_id", orderId),
      ),
      totals: queryEffect<z.infer<typeof publicVwBagTotalsRowSchema>>(
        "vw_bag_totals",
        supabase
          .from("vw_bag_totals")
          .select("*")
          .eq("order_id", orderId)
          .maybeSingle(),
      ),
    }).pipe(
      Effect.flatMap(({ order, items, totals }) =>
        Effect.try({
          try: () => ({
            order: publicOrdersRowSchema.parse(order),
            items: z.array(publicVwStorefrontBagItemsRowSchema).parse(items),
            totals: publicVwBagTotalsRowSchema.parse(totals),
          }),
          catch: e =>
            new ValidationError({
              schema: "active_order",
              message: String(e),
              input: { order, items, totals },
            }),
        }),
      ),
      // INTENTIONAL: a missing order is a valid empty result, not an error.
      Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
      Effect.tapError(error =>
        Effect.logError("getActiveOrder failed").pipe(
          Effect.annotateLogs({ orderId, error }),
        ),
      ),
      Effect.orElseSucceed(
        (): {
          order: z.infer<typeof publicOrdersRowSchema>
          items: z.infer<typeof publicVwStorefrontBagItemsRowSchema>[]
          totals: ActiveOrderTotals
        } | null => null,
      ),
    ),
  )
}

export type ActiveBag = {
  order: z.infer<typeof publicOrdersRowSchema>
  items: z.infer<typeof publicVwStorefrontBagItemsRowSchema>[]
  totals: ActiveOrderTotals
}

/**
 * All active bags (standard + preorder) for the shopper. Two bags may coexist;
 * each is checked out independently. Standard bag is ordered first.
 */
export async function getActiveBags(
  userId?: string,
  sessionId?: string,
): Promise<ActiveBag[]> {
  if (!userId && !sessionId) return []
  const supabase = await createClient()

  let query = supabase
    .from("orders")
    .select("id, bag_type")
    .in("status", ["bag", "payment_due"])
  query = userId
    ? query.eq("user_id", userId)
    : query.eq("sid", sessionId as string)

  // Oldest first: the drawer stacks the stale bag on top (collapsed) and the
  // most recent one at the bottom (expanded).
  const rows = await Effect.runPromise(
    queryEffect("orders", query.order("created_at", { ascending: true })).pipe(
      Effect.tapError(error =>
        Effect.logError("getActiveBags failed").pipe(
          Effect.annotateLogs({ error }),
        ),
      ),
      Effect.orElseSucceed((): { id: string; bag_type: string }[] => []),
    ),
  )

  const bags = await Promise.all(rows.map(row => getActiveOrder(row.id)))
  return bags.filter((b): b is ActiveBag => b !== null && b.items.length > 0)
}

/** Get historical or pending order by ID for the storefront/checkout */
export async function getOrderById(
  orderId: string,
): Promise<OrderDetail | null> {
  const supabase = await createClient()
  return Effect.runPromise(
    queryEffect(
      "orders",
      supabase.from("orders").select("*").eq("id", orderId).maybeSingle(),
    ).pipe(
      Effect.flatMap(order =>
        queryEffect(
          "order_items",
          supabase
            .from("order_items")
            .select(
              `*, offer:offers ( *, product:product_variants ( *, product:products (*) ) )`,
            )
            .eq("order_id", orderId),
        ).pipe(
          Effect.flatMap(items =>
            Effect.try({
              try: (): OrderDetail => {
                const parsedOrder = publicOrdersRowSchema.parse(order)
                return {
                  id: parsedOrder.id,
                  user_id: parsedOrder.user_id,
                  sid: parsedOrder.sid,
                  order_number: parsedOrder.order_number,
                  contact_email: parsedOrder.contact_email,
                  status: parsedOrder.status,
                  created_at: parsedOrder.created_at,
                  payment_method: parsedOrder.payment_method,
                  subtotal_amount: parsedOrder.subtotal_amount,
                  shipping_amount: parsedOrder.shipping_amount,
                  total_amount: parsedOrder.total_amount,
                  amount_due_now: parsedOrder.amount_due_now,
                  balance_due: parsedOrder.balance_due,
                  shipping_address: shippingAddressSchema
                    .nullable()
                    .parse(parsedOrder.shipping_address),
                  gateway_transaction_id: parsedOrder.gateway_transaction_id,
                  gateway_amount: parsedOrder.gateway_amount,
                  gateway_currency: parsedOrder.gateway_currency,
                  items: buildOrderDetailItems(items),
                }
              },
              catch: e =>
                new ValidationError({
                  schema: "order_detail",
                  message: String(e),
                  input: { order, items },
                }),
            }),
          ),
        ),
      ),
      // INTENTIONAL: a missing order is a valid empty result, not an error.
      Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
      Effect.tapError(error =>
        Effect.logError("getOrderById failed").pipe(
          Effect.annotateLogs({ orderId, error }),
        ),
      ),
      Effect.orElseSucceed((): OrderDetail | null => null),
    ),
  )
}

/** List all orders for a specific user */
export async function getOrdersByUser(userId: string) {
  const supabase = await createClient()

  const { data: orders, error } = await supabase
    .from("orders")
    .select("*")
    .eq("user_id", userId)
    .neq("status", "bag")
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
export async function getOrderByPaymentRef(
  paymentRef: string,
): Promise<OrderByPaymentRef | null> {
  const supabase = await createClient()
  return Effect.runPromise(
    queryEffect(
      "orders",
      supabase
        .from("orders")
        .select("*")
        .eq("gateway_transaction_id", paymentRef)
        .maybeSingle(),
    ).pipe(
      Effect.flatMap(order =>
        Effect.try({
          try: (): OrderByPaymentRef => {
            const o = publicOrdersRowSchema.parse(order)
            return {
              id: o.id,
              user_id: o.user_id,
              contact_email: o.contact_email,
              status: o.status,
              created_at: o.created_at,
              payment_method: o.payment_method,
              subtotal_amount: o.subtotal_amount,
              shipping_amount: o.shipping_amount,
              total_amount: o.total_amount,
              amount_due_now: o.amount_due_now,
              balance_due: o.balance_due,
              shipping_address: shippingAddressSchema
                .nullable()
                .parse(o.shipping_address),
              gateway_transaction_id: o.gateway_transaction_id,
              gateway_amount: o.gateway_amount,
              gateway_currency: o.gateway_currency,
            }
          },
          catch: e =>
            new ValidationError({
              schema: "order_by_payment_ref",
              message: String(e),
              input: order,
            }),
        }),
      ),
      // INTENTIONAL: a missing order is a valid empty result, not an error.
      Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
      Effect.tapError(error =>
        Effect.logError("getOrderByPaymentRef failed").pipe(
          Effect.annotateLogs({ error }),
        ),
      ),
      Effect.orElseSucceed((): OrderByPaymentRef | null => null),
    ),
  )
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
    payment_method: true,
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

  const { data, error } = await supabase.rpc("get_or_create_bag", rpcArgs)

  if (error || !data) {
    console.error("Error calling get_or_create_bag RPC:", error)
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

  const [supabase, sessionId] = await Promise.all([
    createClient(),
    getSessionId(),
  ])
  const receiptArgs: { p_order_id: string; p_session_id?: string } = {
    p_order_id: uuidValidation.data,
  }
  if (sessionId) receiptArgs.p_session_id = sessionId

  const { data, error } = await supabase.rpc(
    "get_order_receipt_json",
    receiptArgs,
  )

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
