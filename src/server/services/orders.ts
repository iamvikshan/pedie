import { getUser } from "@lib/auth"
import {
  BadRequestError,
  ConflictError,
  Effect,
  NotFoundError,
  SupabaseQueryError,
  SupabaseRPCError,
  UnauthorizedError,
  type OrderCaller,
  rpcEffect,
} from "@lib/effect"
import {
  clearSessionId,
  getOrCreateSessionId,
  getSessionId,
} from "@lib/session"
import { createClient } from "@lib/supabase/server"
import type { PublicOrdersRow } from "@schemas/supazod"
import type { z } from "@schemas/supazod"
import type { postalAddressSchema } from "@schemas/checkout"

type ServerClient = Awaited<ReturnType<typeof createClient>>

export type { OrderCaller }

type OrderOwner = Pick<PublicOrdersRow, "user_id" | "sid">

export function ownsOrder(order: OrderOwner, caller: OrderCaller): boolean {
  return (
    (caller.userId != null && order.user_id === caller.userId) ||
    (caller.sessionId != null && order.sid === caller.sessionId)
  )
}

export function getOrderCallerKey(caller: OrderCaller): string | null {
  return caller.userId ?? caller.sessionId
}

const UUID_RE = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i

export function getOrderOwnerFilter(caller: OrderCaller): string | null {
  const filters = [
    caller.userId && UUID_RE.test(caller.userId)
      ? `user_id.eq.${caller.userId}`
      : null,
    caller.sessionId && UUID_RE.test(caller.sessionId)
      ? `sid.eq.${caller.sessionId}`
      : null,
  ].filter((filter): filter is string => filter != null)

  return filters.length > 0 ? filters.join(",") : null
}

export async function resolveOrderCaller(): Promise<OrderCaller> {
  const [user, sessionId] = await Promise.all([getUser(), getSessionId()])
  return { userId: user?.id ?? null, sessionId }
}

export type ClaimGuestOrdersResult =
  | { success: true; claimed: number }
  | { success: false; error: string }

function claimGuestOrdersRpcEffect(
  supabase: ServerClient,
  userId: string,
  sessionId: string | null,
): Effect.Effect<number, SupabaseRPCError> {
  if (!sessionId) return Effect.succeed(0)

  return rpcEffect(
    async () => {
      const { data, error } = await supabase.rpc("claim_guest_orders", {
        p_user_id: userId,
        p_session_id: sessionId,
      })
      if (error) throw error
      return data
    },
    "claim_guest_orders",
    { userId },
  )
}

export async function claimGuestOrdersForUser(
  supabase: ServerClient,
  userId: string,
  sessionId: string | null,
): Promise<ClaimGuestOrdersResult> {
  const exit = await Effect.runPromiseExit(
    claimGuestOrdersRpcEffect(supabase, userId, sessionId),
  )

  if (exit._tag === "Failure") {
    console.error("Failed to claim guest orders", {
      error: exit.cause,
      context: { function: "claimGuestOrdersForUser", userId },
    })
    return { success: false, error: "Failed to link your orders." }
  }

  return { success: true, claimed: exit.value }
}

function getServerClientEffect() {
  return Effect.tryPromise({
    try: () => createClient(),
    catch: err =>
      new SupabaseQueryError({
        table: "orders",
        code: "CLIENT_INIT",
        message: String(err),
      }),
  })
}

export function addOrderItemEffect(
  offerId: string,
  quantity: number,
): Effect.Effect<
  { success: true },
  BadRequestError | SupabaseQueryError | SupabaseRPCError
> {
  if (quantity <= 0) {
    return Effect.fail(
      new BadRequestError({ message: "Quantity must be at least 1." }),
    )
  }

  return Effect.gen(function* () {
    const supabase = yield* getServerClientEffect()
    const {
      data: { user },
    } = yield* Effect.tryPromise({
      try: () => supabase.auth.getUser(),
      catch: err =>
        new SupabaseQueryError({
          table: "auth.users",
          code: "AUTH_ERROR",
          message: String(err),
        }),
    })

    const sessionId = yield* Effect.tryPromise({
      try: async () =>
        (await getSessionId()) ?? (user ? null : await getOrCreateSessionId()),
      catch: err =>
        new SupabaseQueryError({
          table: "session",
          code: "SESSION_ERROR",
          message: String(err),
        }),
    })

    const addArgs: {
      p_offer_id: string
      p_quantity: number
      p_user_id?: string
      p_session_id?: string
    } = {
      p_offer_id: offerId,
      p_quantity: quantity,
    }
    if (user?.id) addArgs.p_user_id = user.id
    if (sessionId) addArgs.p_session_id = sessionId

    yield* rpcEffect(
      async () => {
        const { data, error } = await supabase.rpc("add_offer_to_bag", addArgs)
        if (error) throw error
        return data
      },
      "add_offer_to_bag",
      { offerId, quantity },
    )

    return { success: true as const }
  })
}

export function removeOrderItemEffect(
  orderItemId: string,
): Effect.Effect<{ success: true }, SupabaseQueryError | SupabaseRPCError> {
  return Effect.gen(function* () {
    const supabase = yield* getServerClientEffect()
    const {
      data: { user },
    } = yield* Effect.tryPromise({
      try: () => supabase.auth.getUser(),
      catch: err =>
        new SupabaseQueryError({
          table: "auth.users",
          code: "AUTH_ERROR",
          message: String(err),
        }),
    })

    const sessionId = yield* Effect.tryPromise({
      try: async () =>
        (await getSessionId()) ?? (user ? null : await getOrCreateSessionId()),
      catch: err =>
        new SupabaseQueryError({
          table: "session",
          code: "SESSION_ERROR",
          message: String(err),
        }),
    })

    const removeArgs: { p_order_item_id: string; p_session_id?: string } = {
      p_order_item_id: orderItemId,
    }
    if (sessionId) removeArgs.p_session_id = sessionId

    yield* rpcEffect(
      async () => {
        const { data, error } = await supabase.rpc(
          "remove_bag_item",
          removeArgs,
        )
        if (error) throw error
        return data
      },
      "remove_bag_item",
      { orderItemId },
    )

    return { success: true as const }
  })
}

export function updateDraftContactEffect(
  orderId: string,
  contactEmail: string,
  contactPhone: string,
): Effect.Effect<{ success: true }, NotFoundError | SupabaseQueryError> {
  return Effect.gen(function* () {
    const supabase = yield* getServerClientEffect()
    const result = yield* Effect.tryPromise({
      try: () =>
        supabase
          .from("orders")
          .update({
            contact_email: contactEmail,
            contact_phone: contactPhone,
          })
          .eq("id", orderId)
          .eq("status", "bag")
          .select("id"),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })
    if (result.error) {
      return yield* Effect.fail(
        new SupabaseQueryError({
          table: "orders",
          code: result.error.code,
          message: result.error.message,
        }),
      )
    }
    if (result.data.length === 0) {
      return yield* Effect.fail(
        new NotFoundError({ resource: "Order", identifier: orderId }),
      )
    }
    return { success: true as const }
  })
}

export function updateDraftShippingEffect(
  orderId: string,
  shippingAddress: z.infer<typeof postalAddressSchema>,
): Effect.Effect<{ success: true }, NotFoundError | SupabaseQueryError> {
  return Effect.gen(function* () {
    const supabase = yield* getServerClientEffect()
    const result = yield* Effect.tryPromise({
      try: () =>
        supabase
          .from("orders")
          .update({ shipping_address: shippingAddress })
          .eq("id", orderId)
          .eq("status", "bag")
          .select("id"),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })
    if (result.error) {
      return yield* Effect.fail(
        new SupabaseQueryError({
          table: "orders",
          code: result.error.code,
          message: result.error.message,
        }),
      )
    }
    if (result.data.length === 0) {
      return yield* Effect.fail(
        new NotFoundError({ resource: "Order", identifier: orderId }),
      )
    }
    return { success: true as const }
  })
}

export function applyCouponEffect(
  orderId: string,
  code: string | null,
): Effect.Effect<
  { success: true },
  BadRequestError | SupabaseQueryError | SupabaseRPCError
> {
  const trimmedCode = code && code.trim() !== "" ? code.trim() : null

  return Effect.gen(function* () {
    const supabase = yield* getServerClientEffect()
    const sessionId = yield* Effect.tryPromise({
      try: () => getOrCreateSessionId(),
      catch: err =>
        new SupabaseQueryError({
          table: "session",
          code: "SESSION_ERROR",
          message: String(err),
        }),
    })

    const couponArgs: {
      p_order_id: string
      p_code: string
      p_session_id?: string
    } = {
      p_order_id: orderId,
      p_code: trimmedCode ?? "",
    }
    if (sessionId) couponArgs.p_session_id = sessionId

    yield* rpcEffect(
      async () => {
        const { data, error } = await supabase.rpc(
          "apply_bag_coupon",
          couponArgs,
        )
        if (error) throw error
        return data
      },
      "apply_bag_coupon",
      { orderId },
    ).pipe(
      Effect.mapError(err =>
        err.code === "P0001"
          ? new BadRequestError({ message: err.message })
          : err,
      ),
    )

    return { success: true as const }
  })
}

export function mapCheckoutBagError(
  err: SupabaseRPCError,
  orderId: string,
): NotFoundError | ConflictError | BadRequestError | SupabaseRPCError {
  switch (err.code) {
    case "P0404":
      return new NotFoundError({ resource: "order", identifier: orderId })
    case "P0409":
      return new ConflictError({ message: err.message })
    case "P0400":
      return new BadRequestError({ message: err.message })
    default:
      return err
  }
}

export function submitOrderEffect(
  orderId: string,
): Effect.Effect<
  { success: true; orderId: string },
  | BadRequestError
  | ConflictError
  | NotFoundError
  | SupabaseQueryError
  | SupabaseRPCError
> {
  return Effect.gen(function* () {
    const supabase = yield* getServerClientEffect()
    const { data: order, error: fetchError } = yield* Effect.tryPromise({
      try: () =>
        supabase
          .from("orders")
          .select("contact_email, contact_phone, shipping_address, status")
          .eq("id", orderId)
          .single(),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })

    if (fetchError) {
      if (fetchError.code === "PGRST116") {
        return yield* Effect.fail(
          new NotFoundError({ resource: "Order", identifier: orderId }),
        )
      }
      return yield* Effect.fail(
        new SupabaseQueryError({
          table: "orders",
          code: fetchError.code,
          message: fetchError.message,
        }),
      )
    }
    if (order.status === "payment_due") {
      return { success: true as const, orderId }
    }
    if (order.status !== "bag") {
      return yield* Effect.fail(
        new ConflictError({ message: "Order is not in bag state." }),
      )
    }
    if (!order.contact_email || !order.contact_phone) {
      return yield* Effect.fail(
        new BadRequestError({ message: "Contact information is incomplete." }),
      )
    }
    if (!order.shipping_address) {
      return yield* Effect.fail(
        new BadRequestError({ message: "Shipping address is incomplete." }),
      )
    }

    const sessionId = yield* Effect.tryPromise({
      try: () => getOrCreateSessionId(),
      catch: err =>
        new SupabaseQueryError({
          table: "session",
          code: "SESSION_ERROR",
          message: String(err),
        }),
    })

    const checkoutArgs: { p_order_id: string; p_session_id?: string } = {
      p_order_id: orderId,
    }
    if (sessionId) checkoutArgs.p_session_id = sessionId

    yield* rpcEffect(
      async () => {
        const { data, error } = await supabase.rpc("checkout_bag", checkoutArgs)
        if (error) throw error
        return data
      },
      "checkout_bag",
      { orderId },
    ).pipe(Effect.mapError(err => mapCheckoutBagError(err, orderId)))

    return { success: true as const, orderId }
  })
}

export function cancelOrderEffect(
  orderId: string,
): Effect.Effect<{ success: true }, NotFoundError | SupabaseQueryError> {
  return Effect.gen(function* () {
    const supabase = yield* getServerClientEffect()
    const result = yield* Effect.tryPromise({
      try: () =>
        supabase
          .from("orders")
          .update({ status: "cancelled" })
          .eq("id", orderId)
          .eq("status", "payment_due")
          .select("id"),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })
    if (result.error) {
      return yield* Effect.fail(
        new SupabaseQueryError({
          table: "orders",
          code: result.error.code,
          message: result.error.message,
        }),
      )
    }
    if (result.data.length === 0) {
      return yield* Effect.fail(
        new NotFoundError({ resource: "Order", identifier: orderId }),
      )
    }
    return { success: true as const }
  })
}

export function claimGuestOrdersEffect(): Effect.Effect<
  { success: true; claimed: number },
  UnauthorizedError | SupabaseQueryError | SupabaseRPCError
> {
  return Effect.gen(function* () {
    const supabase = yield* getServerClientEffect()
    const [userResult, sessionId] = yield* Effect.tryPromise({
      try: () => Promise.all([supabase.auth.getUser(), getSessionId()]),
      catch: err =>
        new SupabaseQueryError({
          table: "auth.users",
          code: "AUTH_ERROR",
          message: String(err),
        }),
    })

    const user = userResult.data.user
    if (!user) {
      return yield* Effect.fail(
        new UnauthorizedError({ message: "You must be signed in." }),
      )
    }

    if (!sessionId) {
      return { success: true as const, claimed: 0 }
    }

    const claimed = yield* claimGuestOrdersRpcEffect(
      supabase,
      user.id,
      sessionId,
    )

    yield* Effect.tryPromise({
      try: () => clearSessionId(),
      catch: err =>
        new SupabaseQueryError({
          table: "session",
          code: "SESSION_CLEAR",
          message: String(err),
        }),
    })

    return { success: true as const, claimed }
  })
}
