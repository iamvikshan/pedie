import {
  Effect,
  NotFoundError,
  queryEffect,
  rpcEffect,
  Cause,
  Exit,
  validatedRpcEffect,
  ValidationError,
} from "@/lib/effect"
import { getOrderOwnerFilter } from "@server/services/orders"
import { createAdminClient } from "@lib/supabase/admin"
import { createClient } from "@lib/supabase/server"

import {
  publicGetOrCreateBagReturnsSchema,
  publicOrdersRowSchema,
  publicPaymentAttemptsRowSchema,
  publicPaymentMethodSchema,
  publicPostalAddressesRowSchema,
  publicProfilesRowSchema,
  publicVwBagTotalsRowSchema,
  publicVwStorefrontBagItemsRowSchema,
  publicVwOrderReceiptsRowSchema,
  publicVwOrderSeoJsonldRowSchema,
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

type OrderPaymentSummary = {
  payment_method: z.infer<typeof publicPaymentMethodSchema> | null
  gateway_transaction_id: string | null
  collected_amount?: number | null
  collected_currency?: string | null
  paymentSummaryUnavailable?: boolean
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
  | "subtotal_amount"
  | "shipping_amount"
  | "total_amount"
  | "amount_due_now"
  | "balance_due"
  | "shipping_address"
  | "gateway_amount"
  | "gateway_currency"
> &
  OrderPaymentSummary & { items: OrderDetailItem[] }

type OrderByPaymentRef = Pick<
  PublicOrdersRow,
  | "id"
  | "user_id"
  | "sid"
  | "contact_email"
  | "status"
  | "created_at"
  | "subtotal_amount"
  | "shipping_amount"
  | "total_amount"
  | "amount_due_now"
  | "balance_due"
  | "shipping_address"
  | "gateway_amount"
  | "gateway_currency"
> &
  OrderPaymentSummary & {
    attempt_status?: z.infer<typeof publicPaymentAttemptsRowSchema>["status"]
    settled_gateway_tx_id: string | null
    settled_receipt_number?: string | null
    attempt_refund_required_at?: string | null
  }

export type ActiveOrderTotals = z.infer<typeof publicVwBagTotalsRowSchema>

type LatestAttemptLookup = {
  unavailable: boolean
  attempt: NonNullable<ActiveBag["latestAttempt"]> | null
}

const latestAttemptSchema = publicPaymentAttemptsRowSchema
  .pick({
    method: true,
    status: true,
    gateway_tx_id: true,
    updated_at: true,
  })
  .extend({
    raw_payload: publicPaymentAttemptsRowSchema.shape.raw_payload.optional(),
  })

function buildRefundRequiredTotalsFallback(
  order: z.infer<typeof publicOrdersRowSchema>,
): ActiveOrderTotals {
  return {
    amount_due_now: order.amount_due_now,
    bag_type: order.bag_type,
    balance_due: order.balance_due,
    discount_total: order.discount_amount,
    gateway_amount: order.gateway_amount,
    gateway_currency: order.gateway_currency,
    kes_usd_rate: order.kes_usd_rate,
    order_id: order.id,
    shipping_cost: order.shipping_amount,
    sid: order.sid,
    subtotal: order.subtotal_amount,
    total: order.total_amount,
    user_id: order.user_id,
  }
}

export async function getActiveOrder(
  orderId: string,
  sessionId?: string,
  options: { includeLatestAttempt?: boolean } = {},
): Promise<ActiveBag | null> {
  const { includeLatestAttempt = true } = options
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
      ).pipe(Effect.catchTag("NotFoundError", () => Effect.succeed(null))),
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
      latestAttemptResult: includeLatestAttempt
        ? queryEffect<Array<NonNullable<ActiveBag["latestAttempt"]>>>(
            "payment_attempts",
            supabase
              .from("payment_attempts")
              .select("method, gateway_tx_id, status, updated_at, raw_payload")
              .eq("order_id", orderId)
              .in("status", ["initiated", "pending_gateway", "failed"])
              .is("refund_required_at", null)
              .order("status", { ascending: true })
              .order("created_at", { ascending: false })
              .order("seq", { ascending: false })
              .limit(20),
          ).pipe(
            Effect.flatMap(raw => {
              const parsed = latestAttemptSchema.array().safeParse(raw)
              if (!parsed.success) {
                return Effect.fail(
                  new ValidationError({
                    schema: "latest_payment_attempt",
                    message: parsed.error.message,
                    input: raw,
                  }),
                )
              }
              const selected =
                parsed.data.find(
                  a =>
                    a.status === "initiated" || a.status === "pending_gateway",
                ) ??
                parsed.data.find(a => a.status === "failed") ??
                null
              const rawPayload =
                selected?.raw_payload &&
                typeof selected.raw_payload === "object" &&
                !Array.isArray(selected.raw_payload)
                  ? (selected.raw_payload as Record<string, unknown>)
                  : null
              const attempt: NonNullable<ActiveBag["latestAttempt"]> | null =
                selected
                  ? {
                      method: selected.method,
                      status: selected.status,
                      gateway_tx_id: selected.gateway_tx_id,
                      updated_at: selected.updated_at,
                      reconciliationRequired:
                        rawPayload?.reconciliation_required === true &&
                        (selected.status === "initiated" ||
                          typeof rawPayload.checkout_request_id === "string"),
                      reconciliationCheckoutRequestId:
                        typeof rawPayload?.checkout_request_id === "string"
                          ? rawPayload.checkout_request_id
                          : null,
                    }
                  : null
              return Effect.succeed<LatestAttemptLookup>({
                unavailable: false,
                attempt,
              })
            }),
            Effect.catchTag("NotFoundError", () =>
              Effect.succeed<LatestAttemptLookup>({
                unavailable: false,
                attempt: null,
              }),
            ),
            Effect.tapError(error =>
              Effect.logError("bag payment attempt unavailable").pipe(
                Effect.annotateLogs({ orderId, error }),
              ),
            ),
            Effect.orElseSucceed((): LatestAttemptLookup => ({
              unavailable: true,
              attempt: null,
            })),
          )
        : Effect.succeed<LatestAttemptLookup>({
            unavailable: false,
            attempt: null,
          }),
    }).pipe(
      Effect.flatMap(
        ({ order, items, totals, siblings, latestAttemptResult }) =>
          Effect.try({
            try: () => {
              const parsedOrder = publicOrdersRowSchema.parse(order)
              if (
                totals === null &&
                parsedOrder.status !== "paid_refund_required"
              ) {
                return null
              }
              const resolvedTotals =
                totals === null
                  ? buildRefundRequiredTotalsFallback(parsedOrder)
                  : publicVwBagTotalsRowSchema.parse(totals)
              return {
                order: parsedOrder,
                items: publicVwStorefrontBagItemsRowSchema.array().parse(items),
                totals: resolvedTotals,
                // Already validated in its own channel above, which is what keeps
                // this try unable to fail on its account.
                siblings,
                latestAttempt: latestAttemptResult.attempt,
                paymentSummaryUnavailable: latestAttemptResult.unavailable,
              }
            },
            catch: e =>
              new ValidationError({
                schema: "active_order",
                message: String(e),
                input: { order, items, totals, siblings },
              }),
          }).pipe(
            Effect.flatMap(parsed =>
              parsed === null
                ? Effect.fail(
                    new NotFoundError({
                      resource: "vw_bag_totals",
                      identifier: orderId,
                    }),
                  )
                : Effect.succeed(parsed),
            ),
          ),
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
  latestAttempt?: {
    status: z.infer<typeof publicPaymentAttemptsRowSchema>["status"]
    method: z.infer<typeof publicPaymentMethodSchema>
    gateway_tx_id: string | null
    updated_at: z.infer<typeof publicPaymentAttemptsRowSchema>["updated_at"]
    reconciliationRequired?: boolean
    reconciliationCheckoutRequestId?: string | null
  } | null
  paymentSummaryUnavailable?: boolean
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
  // Most recent first: active bag is top (expanded), stale bag is below (collapsed).
  const rows = await Effect.runPromise(
    queryEffect(
      "orders",
      supabase
        .from("orders")
        .select("id, bag_type")
        .in("status", ["bag", "payment_due"])
        .or(ownerFilter)
        .order("updated_at", { ascending: false }),
    ).pipe(
      Effect.tapError(error =>
        Effect.logError("getActiveBags failed").pipe(
          Effect.annotateLogs({ error }),
        ),
      ),
      Effect.orElseSucceed((): { id: string; bag_type: string }[] => []),
    ),
  )

  const bags = await Promise.all(
    rows.map(row =>
      getActiveOrder(row.id, sessionId, { includeLatestAttempt: false }),
    ),
  )
  return bags.filter((b): b is ActiveBag => b !== null && b.items.length > 0)
}

/** Get historical or pending order by ID for the storefront/checkout */
export async function getOrderById(
  orderId: string,
): Promise<OrderDetail | null> {
  const supabase = await createClient()
  return Effect.runPromise(
    queryEffect<PublicOrdersRow>(
      "orders",
      supabase.from("orders").select("*").eq("id", orderId).maybeSingle(),
    ).pipe(
      Effect.flatMap(order =>
        Effect.all({
          items: queryEffect(
            "vw_order_items",
            supabase.from("vw_order_items").select("*").eq("order_id", orderId),
          ),
          attemptResult: queryEffect(
            "payment_attempts",
            (() => {
              const query = supabase
                .from("payment_attempts")
                .select("method, gateway_tx_id, collected_amount, currency")
                .eq("order_id", orderId)
              if (order.settled_attempt_id) {
                return query.eq("id", order.settled_attempt_id).maybeSingle()
              }
              if (order.status === "paid_refund_required") {
                return query
                  .not("refund_required_at", "is", null)
                  .order("seq", { ascending: false })
                  .limit(1)
                  .maybeSingle()
              }
              return query
                .order("seq", { ascending: false })
                .limit(1)
                .maybeSingle()
            })(),
          ).pipe(
            Effect.flatMap(raw => {
              const parsed = publicPaymentAttemptsRowSchema
                .pick({
                  method: true,
                  gateway_tx_id: true,
                  collected_amount: true,
                  currency: true,
                })
                .safeParse(raw)
              return parsed.success
                ? Effect.succeed({
                    unavailable: false,
                    attempt: parsed.data,
                  })
                : Effect.fail(
                    new ValidationError({
                      schema: "order_payment_attempt",
                      message: parsed.error.message,
                      input: raw,
                    }),
                  )
            }),
            Effect.catchTag("NotFoundError", () =>
              Effect.succeed({
                unavailable: false,
                attempt: null as {
                  method: z.infer<typeof publicPaymentMethodSchema>
                  gateway_tx_id: string | null
                  collected_amount: number | null
                  currency: string
                } | null,
              }),
            ),
            Effect.tapError(error =>
              Effect.logError("getOrderById payment attempt unavailable").pipe(
                Effect.annotateLogs({ orderId, error }),
              ),
            ),
            Effect.orElseSucceed(() => ({
              unavailable: true,
              attempt: null as {
                method: z.infer<typeof publicPaymentMethodSchema>
                gateway_tx_id: string | null
                collected_amount: number | null
                currency: string
              } | null,
            })),
          ),
        }).pipe(
          Effect.flatMap(({ items, attemptResult }) =>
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
                  payment_method: attemptResult.attempt?.method ?? null,
                  collected_amount:
                    attemptResult.attempt?.collected_amount ?? null,
                  collected_currency: attemptResult.attempt?.currency ?? null,
                  paymentSummaryUnavailable: attemptResult.unavailable,
                  subtotal_amount: parsedOrder.subtotal_amount,
                  shipping_amount: parsedOrder.shipping_amount,
                  total_amount: parsedOrder.total_amount,
                  amount_due_now: parsedOrder.amount_due_now,
                  balance_due: parsedOrder.balance_due,
                  shipping_address: postalAddressSchema
                    .nullable()
                    .parse(parsedOrder.shipping_address),
                  gateway_transaction_id:
                    attemptResult.attempt?.gateway_tx_id ?? null,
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

  return Effect.runPromise(
    Effect.gen(function* () {
      const orders = yield* queryEffect(
        "orders",
        supabase
          .from("orders")
          .select("id, status, total_amount, created_at, settled_attempt_id")
          .eq("user_id", userId)
          .neq("status", "bag")
          .order("created_at", { ascending: false }),
      )

      const attemptIds = orders
        .map(o => o.settled_attempt_id)
        .filter((id): id is string => id !== null)
      const methodByAttempt = new Map<
        string,
        z.infer<typeof publicPaymentMethodSchema>
      >()
      if (attemptIds.length > 0) {
        const attempts = yield* queryEffect(
          "payment_attempts",
          supabase
            .from("payment_attempts")
            .select("id, method")
            .in("id", attemptIds),
        )
        for (const att of attempts) {
          methodByAttempt.set(att.id, att.method)
        }
      }

      return orders.map(order => ({
        id: order.id,
        status: order.status,
        payment_method: order.settled_attempt_id
          ? (methodByAttempt.get(order.settled_attempt_id) ?? null)
          : null,
        total_amount: order.total_amount,
        created_at: order.created_at,
      }))
    }).pipe(
      Effect.tapError(error =>
        Effect.logError("getOrdersByUser failed").pipe(
          Effect.annotateLogs({ userId, error }),
        ),
      ),
      Effect.orElseSucceed(() => []),
    ),
  )
}

/** Find order by gateway checkout or transaction reference */
export async function getOrderByPaymentRef(
  paymentRef: string,
): Promise<OrderByPaymentRef | null> {
  const supabase = createAdminClient()
  return Effect.runPromise(
    queryEffect(
      "payment_attempts",
      supabase
        .from("payment_attempts")
        .select(
          "method, status, gateway_tx_id, refund_required_at, order:orders!payment_attempts_order_id_fkey(*,settled:payment_attempts!orders_settled_attempt_id_fkey(gateway_tx_id, receipt_number))",
        )
        .eq("gateway_tx_id", paymentRef)
        .maybeSingle(),
    ).pipe(
      Effect.flatMap(attempt =>
        Effect.try({
          try: (): OrderByPaymentRef => {
            const row = publicPaymentAttemptsRowSchema
              .pick({
                method: true,
                status: true,
                gateway_tx_id: true,
                refund_required_at: true,
              })
              .extend({
                order: publicOrdersRowSchema.extend({
                  settled: publicPaymentAttemptsRowSchema
                    .pick({ gateway_tx_id: true, receipt_number: true })
                    .nullable(),
                }),
              })
              .parse(attempt)
            const o = row.order
            return {
              id: o.id,
              user_id: o.user_id,
              sid: o.sid,
              contact_email: o.contact_email,
              status: o.status,
              created_at: o.created_at,
              payment_method: row.method,
              attempt_status: row.status,
              subtotal_amount: o.subtotal_amount,
              shipping_amount: o.shipping_amount,
              total_amount: o.total_amount,
              amount_due_now: o.amount_due_now,
              balance_due: o.balance_due,
              shipping_address: postalAddressSchema
                .nullable()
                .parse(o.shipping_address),
              gateway_transaction_id: row.gateway_tx_id,
              settled_gateway_tx_id: o.settled?.gateway_tx_id ?? null,
              settled_receipt_number: o.settled?.receipt_number ?? null,
              attempt_refund_required_at: row.refund_required_at,
              gateway_amount: o.gateway_amount,
              gateway_currency: o.gateway_currency,
            }
          },
          catch: e =>
            new ValidationError({
              schema: "order_by_payment_ref",
              message: String(e),
              input: attempt,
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

  const [profileExit, addressExit] = await Promise.all([
    Effect.runPromiseExit(
      queryEffect<unknown>(
        "profiles",
        supabase
          .from("profiles")
          .select("email, phone, first_name, last_name")
          .eq("id", userId)
          .single(),
      ).pipe(
        Effect.tapError(error =>
          error._tag === "NotFoundError"
            ? Effect.void
            : Effect.logError("Failed to fetch checkout profile prefill").pipe(
                Effect.annotateLogs({ userId, error }),
              ),
        ),
      ),
    ),
    Effect.runPromiseExit(
      queryEffect<unknown>(
        "postal_addresses",
        supabase
          .from("postal_addresses")
          .select("*")
          .eq("user_id", userId)
          .eq("is_default", true)
          .maybeSingle(),
      ).pipe(
        Effect.tapError(error =>
          error._tag === "NotFoundError"
            ? Effect.void
            : Effect.logError("Failed to fetch checkout address prefill").pipe(
                Effect.annotateLogs({ userId, error }),
              ),
        ),
      ),
    ),
  ])

  let profile = null
  if (Exit.isSuccess(profileExit) && profileExit.value) {
    const profileSchema = publicProfilesRowSchema.pick({
      email: true,
      phone: true,
      first_name: true,
      last_name: true,
    })
    const parsedProfile = profileSchema.safeParse(profileExit.value)
    if (parsedProfile.success) {
      profile = parsedProfile.data
    }
  }

  let defaultAddress = null
  if (Exit.isSuccess(addressExit) && addressExit.value) {
    try {
      defaultAddress = publicPostalAddressesRowSchema.parse(addressExit.value)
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

  const exit = await Effect.runPromiseExit(
    validatedRpcEffect(
      async () => {
        const { data, error } = await supabase.rpc("get_or_create_bag", rpcArgs)
        if (error) throw error
        return data
      },
      "get_or_create_bag",
      publicGetOrCreateBagReturnsSchema,
      "publicGetOrCreateBagReturnsSchema",
    ),
  )

  if (Exit.isFailure(exit)) {
    const failure = Cause.findErrorOption(exit.cause)
    console.error({
      context: { function: "getOrCreateActiveOrder", rpc: "get_or_create_bag" },
      error: failure._tag === "Some" ? failure.value : Cause.pretty(exit.cause),
    })
    return null
  }
  const [bag] = exit.value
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
  const exit = await Effect.runPromiseExit(
    queryEffect<unknown>(
      "vw_order_seo_jsonld",
      supabase
        .from("vw_order_seo_jsonld")
        .select("jsonld")
        .eq("order_id", uuidValidation.data)
        .maybeSingle(),
    ).pipe(
      Effect.tapError(error =>
        Effect.logError("Error fetching order SEO JSON-LD").pipe(
          Effect.annotateLogs({ orderId: uuidValidation.data, error }),
        ),
      ),
    ),
  )

  if (Exit.isFailure(exit)) {
    return null
  }

  const parsed = publicVwOrderSeoJsonldRowSchema
    .pick({ jsonld: true })
    .parse(exit.value)

  return parsed.jsonld as Record<string, unknown>
}
