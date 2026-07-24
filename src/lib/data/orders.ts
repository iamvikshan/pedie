import { Effect, queryEffect, ValidationError } from "@/lib/effect"
import {
  getOrderOwnerFilter,
  ownsOrder,
  type OrderCaller,
} from "@lib/order-ownership"
import { createAdminClient } from "@lib/supabase/admin"
import { createClient } from "@lib/supabase/server"

import {
  publicOrdersRowSchema,
  publicPostalAddressesRowSchema,
  publicVwBagTotalsRowSchema,
  publicVwStorefrontBagItemsRowSchema,
  publicVwOrderReceiptsRowSchema,
  publicVwOrderItemsRowSchema,
} from "@schemas/supazod"
import type { PublicOrdersRow } from "@schemas/supazod"
import { z } from "@schemas/supazod"
import { postalAddressSchema } from "@schemas/checkout"

type OrderDetailItem = {
  id: string
  product_name: string
  listing_sku: string
  unit_price: number
}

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
  | "sid"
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
  const ownerFilter = getOrderOwnerFilter({
    userId: userId ?? null,
    sessionId: sessionId ?? null,
  })
  if (!ownerFilter) return []

  const supabase = await createClient()
  const query = supabase
    .from("orders")
    .select("id, bag_type")
    .in("status", ["bag", "payment_due"])
    .or(ownerFilter)

  // Most recent first: active bag is top (expanded), stale bag is below (collapsed).
  const rows = await Effect.runPromise(
    queryEffect("orders", query.order("updated_at", { ascending: false })).pipe(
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
          "vw_order_items",
          supabase.from("vw_order_items").select("*").eq("order_id", orderId),
        ).pipe(
          Effect.flatMap(items =>
            Effect.try({
              try: (): OrderDetail => {
                const parsedOrder = publicOrdersRowSchema.parse(order)
                const parsedItems = z
                  .array(publicVwOrderItemsRowSchema)
                  .parse(items)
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
                  shipping_address: postalAddressSchema
                    .nullable()
                    .parse(parsedOrder.shipping_address),
                  gateway_transaction_id: parsedOrder.gateway_transaction_id,
                  gateway_amount: parsedOrder.gateway_amount,
                  gateway_currency: parsedOrder.gateway_currency,
                  items: parsedItems.map(item => ({
                    id: item.id ?? "",
                    product_name: item.product_name ?? "Unknown Product",
                    listing_sku: item.sku ?? "N/A",
                    unit_price: item.unit_price ?? 0,
                  })),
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
  const supabase = createAdminClient()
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
              sid: o.sid,
              contact_email: o.contact_email,
              status: o.status,
              created_at: o.created_at,
              payment_method: o.payment_method,
              subtotal_amount: o.subtotal_amount,
              shipping_amount: o.shipping_amount,
              total_amount: o.total_amount,
              amount_due_now: o.amount_due_now,
              balance_due: o.balance_due,
              shipping_address: postalAddressSchema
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

export type OrderReceiptDetails = {
  order: z.infer<typeof publicVwOrderReceiptsRowSchema>
  items: z.infer<typeof publicVwOrderItemsRowSchema>[]
}

export async function getConfirmedOrder(
  orderId: string,
  caller?: OrderCaller,
): Promise<OrderReceiptDetails | null> {
  const uuidValidation = z.uuid().safeParse(orderId)
  if (!uuidValidation.success) {
    return null
  }

  const supabase = await createClient()

  const clientFetch = Effect.all({
    order: queryEffect<z.infer<typeof publicVwOrderReceiptsRowSchema> | null>(
      "vw_order_receipts",
      supabase
        .from("vw_order_receipts")
        .select("*")
        .eq("id", uuidValidation.data)
        .maybeSingle(),
    ),
    items: queryEffect<z.infer<typeof publicVwOrderItemsRowSchema>[]>(
      "vw_order_items",
      supabase
        .from("vw_order_items")
        .select("*")
        .eq("order_id", uuidValidation.data),
    ),
  }).pipe(
    Effect.flatMap(({ order, items }) => {
      if (!order) return Effect.succeed(null)
      return Effect.try({
        try: (): OrderReceiptDetails => ({
          order: publicVwOrderReceiptsRowSchema.parse(order),
          items: z.array(publicVwOrderItemsRowSchema).parse(items),
        }),
        catch: e =>
          new ValidationError({
            schema: "order_receipt_details",
            message: String(e),
            input: { order, items },
          }),
      })
    }),
    Effect.tapError(error =>
      Effect.logError("getConfirmedOrder client fetch failed").pipe(
        Effect.annotateLogs({ orderId, error }),
      ),
    ),
    Effect.orElseSucceed((): OrderReceiptDetails | null => null),
  )

  const result = await Effect.runPromise(clientFetch)
  if (result) return result

  if (!caller) return null

  const adminClient = createAdminClient()

  const ownershipRow = await adminClient
    .from("orders")
    .select("user_id, sid")
    .eq("id", uuidValidation.data)
    .maybeSingle()

  if (ownershipRow.error || !ownershipRow.data) {
    console.error("getConfirmedOrder admin ownership lookup failed", {
      orderId,
      error: ownershipRow.error,
    })
    return null
  }

  if (!ownsOrder(ownershipRow.data, caller)) return null

  const adminFetch = Effect.all({
    order: queryEffect<z.infer<typeof publicVwOrderReceiptsRowSchema> | null>(
      "vw_order_receipts",
      adminClient
        .from("vw_order_receipts")
        .select("*")
        .eq("id", uuidValidation.data)
        .maybeSingle(),
    ),
    items: queryEffect<z.infer<typeof publicVwOrderItemsRowSchema>[]>(
      "vw_order_items",
      adminClient
        .from("vw_order_items")
        .select("*")
        .eq("order_id", uuidValidation.data),
    ),
  }).pipe(
    Effect.flatMap(({ order, items }) => {
      if (!order) return Effect.succeed(null)
      return Effect.try({
        try: (): OrderReceiptDetails => ({
          order: publicVwOrderReceiptsRowSchema.parse(order),
          items: z.array(publicVwOrderItemsRowSchema).parse(items),
        }),
        catch: e =>
          new ValidationError({
            schema: "admin_order_receipt_details",
            message: String(e),
            input: { order, items },
          }),
      })
    }),
    Effect.tapError(error =>
      Effect.logError("getConfirmedOrder admin fallback failed").pipe(
        Effect.annotateLogs({ orderId, error }),
      ),
    ),
    Effect.orElseSucceed((): OrderReceiptDetails | null => null),
  )

  return Effect.runPromise(adminFetch)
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
