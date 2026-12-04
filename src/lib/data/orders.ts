import {
  Effect,
  queryEffect,
  rpcEffect,
  runSafe,
  ValidationError,
} from "@/lib/effect"
import { getOrderOwnerFilter } from "@server/services/orders"
import { createAdminClient } from "@lib/supabase/admin"
import { createClient } from "@lib/supabase/server"

import {
  publicGetOrCreateBagReturnsSchema,
  publicOrdersRowSchema,
  publicPostalAddressesRowSchema,
  publicProfilesRowSchema,
  publicVwBagTotalsRowSchema,
  publicVwStorefrontBagItemsRowSchema,
  publicVwOrderReceiptsRowSchema,
  publicVwOrderItemsRowSchema,
} from "@schemas/supazod"
import type { PublicOrdersRow } from "@schemas/supazod"
import { z } from "@schemas/supazod"
import { postalAddressSchema } from "@schemas/checkout"
import { bagSiblingsResponseSchema, type BagSiblings } from "@schemas/offers"

export type OrderDetailItem = {
  id: string
  product_name: string
  sku: string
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

export async function getActiveOrder(
  orderId: string,
  sessionId?: string,
): Promise<ActiveBag | null> {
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
      // Resolved WITH the bag, not after it. Every group the drawer needs
      // arrives in the same trip as the lines it belongs to, so the stacks
      // render complete on first paint instead of growing under the shopper.
      //
      // NEVER FATAL, and that has to hold for BOTH failure modes. This is an
      // enhancement to a bag, and a bag that cannot be read is a shopper
      // bounced out of checkout. Sharing an `Effect.all` with the lines and
      // totals would otherwise make any failure here — a session the caller
      // did not thread through, an order in a status this function has not
      // been taught about — fail the whole load, which `orElseSucceed` then
      // turns into a silent redirect home.
      //
      // The call AND its parse both live in this channel, so neither can
      // reach the shared `Effect.try` and take the whole load down with them.
      siblings: rpcEffect(async () => {
        const args: { p_order_id: string; p_session_id?: string } = {
          p_order_id: orderId,
        }
        if (sessionId) args.p_session_id = sessionId
        const { data, error } = await supabase.rpc("get_bag_siblings", args)
        if (error) throw error
        return data
      }, "get_bag_siblings").pipe(
        // Parsed HERE, inside the channel, not in the shared try below. Both
        // ways this can fail — the RPC raising, and the RPC succeeding with a
        // payload the schema rejects because it changed without a regen — then
        // travel the same error path, so both get the same warn and the same
        // fallback. A parse in the shared try would instead throw where the
        // order, items and totals are validated, failing the whole load.
        Effect.flatMap(raw => {
          const parsed = bagSiblingsResponseSchema.safeParse(raw)
          return parsed.success
            ? Effect.succeed(parsed.data)
            : Effect.fail(
                new ValidationError({
                  schema: "bag_siblings",
                  message: parsed.error.message,
                  input: raw,
                }),
              )
        }),
        Effect.tapError(error =>
          Effect.logWarning("bag siblings unavailable").pipe(
            Effect.annotateLogs({ orderId, error }),
          ),
        ),
        Effect.orElseSucceed((): BagSiblings => ({})),
      ),
    }).pipe(
      Effect.flatMap(({ order, items, totals, siblings }) =>
        Effect.try({
          try: () => ({
            order: publicOrdersRowSchema.parse(order),
            items: publicVwStorefrontBagItemsRowSchema.array().parse(items),
            totals: publicVwBagTotalsRowSchema.parse(totals),
            // Already validated in its own channel above, which is what keeps
            // this try unable to fail on its account.
            siblings,
          }),
          catch: e =>
            new ValidationError({
              schema: "active_order",
              message: String(e),
              input: { order, items, totals, siblings },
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
      Effect.orElseSucceed((): ActiveBag | null => null),
    ),
  )
}

export type ActiveBag = {
  order: z.infer<typeof publicOrdersRowSchema>
  items: z.infer<typeof publicVwStorefrontBagItemsRowSchema>[]
  totals: ActiveOrderTotals
  /** Every unit of each product in the bag, keyed by `product_id`. */
  siblings: BagSiblings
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

  const bags = await Promise.all(
    rows.map(row => getActiveOrder(row.id, sessionId)),
  )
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
                const parsedItems = publicVwOrderItemsRowSchema
                  .array()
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
                    product_name: item.product_name ?? "",
                    sku: item.sku ?? "N/A",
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
    const profileSchema = publicProfilesRowSchema.pick({
      email: true,
      phone: true,
      first_name: true,
      last_name: true,
    })
    const parsedProfile = profileSchema.safeParse(profileRes.data)
    if (parsedProfile.success) {
      profile = parsedProfile.data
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

/**
 * One row of `get_or_create_bag`. The RPC is `RETURNS TABLE`, so supazod types
 * its return as an array; this row type is derived from that schema rather than
 * hand-written, so a column rename in a later migration surfaces here as a type
 * error instead of a silent runtime null.
 */
type ActiveBagRow = z.infer<typeof publicGetOrCreateBagReturnsSchema>[number]

export async function getOrCreateActiveOrder(
  userId?: string,
  sessionId?: string,
): Promise<ActiveBagRow | null> {
  if (!userId && !sessionId) {
    return null
  }

  const supabase = await createClient()
  const rpcArgs: { p_user_id?: string; p_session_id?: string } = {}
  if (userId) rpcArgs.p_user_id = userId
  if (sessionId) rpcArgs.p_session_id = sessionId

  const result = await runSafe(
    rpcEffect(async () => {
      const { data, error } = await supabase.rpc("get_or_create_bag", rpcArgs)
      if (error) throw error
      return data
    }, "get_or_create_bag"),
  )

  if (!result.ok) {
    console.error({
      context: { function: "getOrCreateActiveOrder", rpc: "get_or_create_bag" },
      error: { code: result.error.code, message: result.error.message },
    })
    return null
  }
  const data = result.data

  // RETURNS TABLE: parse the array, then take the row. Parsing the element
  // schema against the array failed for every caller, so this returned null
  // unconditionally and bounced /checkout to the home page.
  const parsed = publicGetOrCreateBagReturnsSchema.safeParse(data)
  if (!parsed.success) {
    console.error(
      "Schema validation error on get_or_create_active_order return:",
      parsed.error,
    )
    return null
  }

  const [bag] = parsed.data
  if (!bag) {
    console.error("get_or_create_bag returned no rows", {
      context: { function: "getOrCreateActiveOrder" },
    })
    return null
  }

  return bag
}

export type OrderReceiptDetails = {
  order: z.infer<typeof publicVwOrderReceiptsRowSchema>
  items: z.infer<typeof publicVwOrderItemsRowSchema>[]
}

type ReceiptClient = Awaited<ReturnType<typeof createClient>>

/**
 * Receipt query pipeline for getConfirmedOrder: vw_order_receipts +
 * vw_order_items fetch/parse/error handling under the RLS-scoped client.
 */
function fetchOrderReceipt(
  client: ReceiptClient,
  orderId: string,
  label: string,
) {
  return Effect.all({
    order: queryEffect<z.infer<typeof publicVwOrderReceiptsRowSchema> | null>(
      "vw_order_receipts",
      client
        .from("vw_order_receipts")
        .select("*")
        .eq("id", orderId)
        .maybeSingle(),
    ),
    items: queryEffect<z.infer<typeof publicVwOrderItemsRowSchema>[]>(
      "vw_order_items",
      client.from("vw_order_items").select("*").eq("order_id", orderId),
    ),
  }).pipe(
    Effect.flatMap(({ order, items }) => {
      if (!order) return Effect.succeed(null)
      return Effect.try({
        try: (): OrderReceiptDetails => ({
          order: publicVwOrderReceiptsRowSchema.parse(order),
          items: publicVwOrderItemsRowSchema.array().parse(items),
        }),
        catch: e =>
          new ValidationError({
            schema: label,
            message: String(e),
            input: { order, items },
          }),
      })
    }),
    Effect.tapError(error =>
      Effect.logError(`getConfirmedOrder ${label} failed`).pipe(
        Effect.annotateLogs({ orderId, error }),
      ),
    ),
    Effect.orElseSucceed((): OrderReceiptDetails | null => null),
  )
}

export async function getConfirmedOrder(
  orderId: string,
): Promise<OrderReceiptDetails | null> {
  const uuidValidation = publicOrdersRowSchema.shape.id.safeParse(orderId)
  if (!uuidValidation.success) {
    return null
  }

  // RLS-only: a guest reads their own receipt via the x-store-session header
  // (session_id() -> orders_owner_read) and an authenticated buyer via
  // auth.uid(). No service-role bypass — the sid/uid the RLS client already
  // carries is the sole ownership boundary, so there is nothing to leak.
  const supabase = await createClient()
  return Effect.runPromise(
    fetchOrderReceipt(supabase, uuidValidation.data, "order_receipt_details"),
  )
}

export async function getOrderSeoJsonLd(
  orderId: string,
): Promise<Record<string, unknown> | null> {
  const uuidValidation = publicOrdersRowSchema.shape.id.safeParse(orderId)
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
