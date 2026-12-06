import {
  BadRequestError,
  Effect,
  GatewayError,
  NotFoundError,
  queryEffect,
  RateLimitError,
  rpcEffect,
  SupabaseQueryError,
  UnauthorizedError,
  validatedRpcEffect,
} from "@lib/effect"
import { sendOrderPaymentConfirmation } from "@lib/email/payment-confirmation"
import { createAdminClient } from "@lib/supabase/admin"
import {
  publicClaimPaymentOutboxReturnsSchema,
  publicOrdersRowSchema,
  publicPaymentAttemptsRowSchema,
  publicPaymentMethodSchema,
  publicReserveReceiptResendReturnsSchema,
  type PublicOrdersRow,
  type PublicPaymentOutboxRow,
} from "@schemas/supazod"
import { ownsOrder, resolveOrderCaller } from "./orders"

const RESEND_COOLDOWN_SECONDS = 60
const MAX_CUSTOMER_RESENDS = 3
const MAX_OUTBOX_ATTEMPTS = 5

type OutboxOrderSummary = Pick<
  PublicOrdersRow,
  "id" | "user_id" | "contact_email" | "amount_due_now"
>

export type DrainOutboxDeps = {
  claimOutbox?: (limit: number) => Promise<PublicPaymentOutboxRow[]>
  fetchOrder?: (orderId: string) => Promise<OutboxOrderSummary | null>
  sendConfirmation?: typeof sendOrderPaymentConfirmation
  markSent?: (id: string, claim: number) => Promise<boolean>
  markRetryOrFailed?: (
    id: string,
    status: "pending" | "failed",
    nextAttemptAt: string,
    lastError: string,
    claim: number,
  ) => Promise<void>
}

function fetchOrderForReceipt(orderId: string) {
  const admin = createAdminClient()
  return Effect.tryPromise({
    try: async () => {
      const { data: rawOrder, error } = await admin
        .from("orders")
        .select(
          "id, user_id, sid, status, contact_email, amount_due_now, settled_attempt_id",
        )
        .eq("id", orderId)
        .maybeSingle()

      if (error || !rawOrder) return null

      const order = publicOrdersRowSchema
        .pick({
          id: true,
          user_id: true,
          sid: true,
          status: true,
          contact_email: true,
          amount_due_now: true,
          settled_attempt_id: true,
        })
        .parse(rawOrder)

      const attemptSchema = publicPaymentAttemptsRowSchema.pick({
        method: true,
        receipt_number: true,
        gateway_tx_id: true,
      })
      let attempt: ReturnType<typeof attemptSchema.parse> | null = null
      if (order.settled_attempt_id) {
        const attemptRes = await admin
          .from("payment_attempts")
          .select("method, receipt_number, gateway_tx_id")
          .eq("id", order.settled_attempt_id)
          .maybeSingle()
        if (attemptRes.error) {
          throw attemptRes.error
        }
        attempt = attemptRes.data ? attemptSchema.parse(attemptRes.data) : null
      }

      return { order, attempt }
    },
    catch: err =>
      new SupabaseQueryError({
        table: "orders",
        code: "UNKNOWN",
        message: String(err),
      }),
  })
}

function releaseResendSlot(
  orderId: string,
  reservationToken: string | null,
): Promise<void> {
  if (!reservationToken) return Promise.resolve()
  return Effect.runPromise(
    rpcEffect(async () => {
      const { error } = await createAdminClient().rpc(
        "release_receipt_resend",
        { p_order_id: orderId, p_reservation_token: reservationToken },
      )
      if (error) throw error
      return undefined
    }, "release_receipt_resend").pipe(
      Effect.asVoid,
      Effect.catchTag("SupabaseRPCError", error =>
        Effect.sync(() => {
          console.warn("[NOTIFICATIONS] Failed to release resend slot", {
            orderId,
            error: { code: error.code, message: error.message },
          })
        }),
      ),
    ),
  )
}

function loadValidResendOrderEffect(
  orderId: string,
  resolveCaller: typeof resolveOrderCaller,
  loadOrder: typeof fetchOrderForReceipt,
) {
  return Effect.gen(function* () {
    const caller = yield* Effect.tryPromise({
      try: () => resolveCaller(),
      catch: err =>
        new SupabaseQueryError({
          table: "session",
          code: "CALLER_ERROR",
          message: String(err),
        }),
    })

    if (!caller.userId && !caller.sessionId) {
      return yield* Effect.fail(
        new UnauthorizedError({ message: "Unauthorized" }),
      )
    }

    const record = yield* loadOrder(orderId)
    if (!record || !ownsOrder(record.order, caller)) {
      return yield* Effect.fail(
        new NotFoundError({ resource: "Order", identifier: orderId }),
      )
    }

    const { order, attempt } = record
    if (order.status !== "processing" && order.status !== "fulfilled") {
      return yield* Effect.fail(
        new BadRequestError({
          message: "No receipt is available for this order status.",
        }),
      )
    }

    const paymentMethod = attempt?.method
    const receiptNumber = attempt?.receipt_number ?? attempt?.gateway_tx_id
    if (!paymentMethod || !receiptNumber) {
      return yield* Effect.fail(
        new BadRequestError({
          message: "No receipt is available for this order yet.",
        }),
      )
    }

    return { order, paymentMethod, receiptNumber }
  })
}

export type ResendReceiptDeps = {
  resolveCaller?: typeof resolveOrderCaller
  fetchOrderForReceipt?: typeof fetchOrderForReceipt
  reserveResendSlot?: typeof reserveResendSlotEffect
  releaseResendSlot?: typeof releaseResendSlot
  sendConfirmation?: typeof sendOrderPaymentConfirmation
}

function reserveResendSlotEffect(
  orderId: string,
  recipient: string,
): Effect.Effect<string | null, RateLimitError | SupabaseQueryError> {
  const admin = createAdminClient()
  return validatedRpcEffect(
    async () => {
      const { data, error } = await admin.rpc("reserve_receipt_resend", {
        p_order_id: orderId,
        p_recipient: recipient,
        p_cooldown_seconds: RESEND_COOLDOWN_SECONDS,
        p_max_resends: MAX_CUSTOMER_RESENDS,
      })
      if (error) throw error
      return data
    },
    "reserve_receipt_resend",
    publicReserveReceiptResendReturnsSchema,
    "reserve_receipt_resend",
  ).pipe(
    Effect.mapError(
      err =>
        new SupabaseQueryError({
          table: "notification_log",
          code: err._tag === "ValidationError" ? "RESEND_VALIDATION" : err.code,
          message: err.message,
        }),
    ),
    Effect.flatMap(
      (
        rows,
      ): Effect.Effect<string | null, RateLimitError | SupabaseQueryError> => {
        const reservation = rows[0]
        if (!reservation) {
          return Effect.fail(
            new SupabaseQueryError({
              table: "notification_log",
              code: "RESEND_RESERVATION_MISSING",
              message: "Receipt resend reservation returned no row.",
            }),
          )
        }
        if (reservation.allowed) {
          return Effect.succeed(reservation.reservation_token ?? null)
        }
        if (reservation.reason === "max_resends") {
          return Effect.fail(
            new RateLimitError({
              message:
                "Maximum receipt resends reached. Please contact support if you still haven't received it.",
            }),
          )
        }
        const retryAfterSeconds = Math.max(
          1,
          reservation.retry_after_seconds ?? 1,
        )
        return Effect.fail(
          new RateLimitError({
            message: `Please wait ${retryAfterSeconds}s before requesting another receipt.`,
            retryAfterSeconds,
          }),
        )
      },
    ),
  )
}

export function resendPaymentReceiptEffect(
  orderId: string,
  deps: ResendReceiptDeps = {},
): Effect.Effect<
  { success: true },
  | BadRequestError
  | GatewayError
  | NotFoundError
  | RateLimitError
  | SupabaseQueryError
  | UnauthorizedError
> {
  return Effect.gen(function* () {
    const resolveCaller = deps.resolveCaller ?? resolveOrderCaller
    const loadOrder = deps.fetchOrderForReceipt ?? fetchOrderForReceipt
    const reserveSlot = deps.reserveResendSlot ?? reserveResendSlotEffect
    const releaseSlot = deps.releaseResendSlot ?? releaseResendSlot
    const dispatchReceipt =
      deps.sendConfirmation ?? sendOrderPaymentConfirmation

    const { order, paymentMethod, receiptNumber } =
      yield* loadValidResendOrderEffect(orderId, resolveCaller, loadOrder)

    const reservationToken = yield* reserveSlot(
      order.id,
      order.contact_email ?? "",
    )

    yield* Effect.tryPromise({
      try: () =>
        dispatchReceipt(
          {
            id: order.id,
            user_id: order.user_id,
            contact_email: order.contact_email,
            amount_due_now: order.amount_due_now,
          },
          {
            method: paymentMethod,
            receiptNumber,
          },
          { force: true, reservationToken },
        ),
      catch: err =>
        new GatewayError({
          gateway: "resend",
          message:
            err instanceof Error ? err.message : "Failed to resend receipt",
        }),
    }).pipe(
      Effect.tapError(() =>
        Effect.promise(() => releaseSlot(order.id, reservationToken)).pipe(
          Effect.ignore,
        ),
      ),
    )

    return { success: true as const }
  })
}

async function claimOutboxRows(
  limit: number,
): Promise<PublicPaymentOutboxRow[]> {
  return Effect.runPromise(
    validatedRpcEffect(
      async () => {
        const { data, error } = await createAdminClient().rpc(
          "claim_payment_outbox",
          { p_limit: limit },
        )
        if (error) throw error
        return data
      },
      "claim_payment_outbox",
      publicClaimPaymentOutboxReturnsSchema,
      "claim_payment_outbox",
    ),
  )
}

const outboxOrderSummarySchema = publicOrdersRowSchema.pick({
  id: true,
  user_id: true,
  contact_email: true,
  amount_due_now: true,
})

async function fetchOutboxOrder(
  orderId: string,
): Promise<OutboxOrderSummary | null> {
  return await Effect.runPromise(
    queryEffect(
      "orders",
      createAdminClient()
        .from("orders")
        .select("id, user_id, contact_email, amount_due_now")
        .eq("id", orderId)
        .maybeSingle(),
    ).pipe(
      Effect.map(data => outboxOrderSummarySchema.parse(data)),
      Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
    ),
  )
}

async function markOutboxSent(id: string, claim: number): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("payment_outbox")
    .update({
      status: "sent",
      processed_at: new Date().toISOString(),
      last_error: null,
    })
    .eq("id", id)
    .eq("status", "processing")
    .eq("attempts", claim)
    .select("id")
  if (error) throw error
  return data.length > 0
}

async function markOutboxRetryOrFailed(
  id: string,
  status: "pending" | "failed",
  nextAttemptAt: string,
  lastError: string,
  claim: number,
): Promise<void> {
  const { error } = await createAdminClient()
    .from("payment_outbox")
    .update({
      status,
      next_attempt_at: nextAttemptAt,
      last_error: lastError,
    })
    .eq("id", id)
    .eq("status", "processing")
    .eq("attempts", claim)
  if (error) throw error
}

function readReceiptPayload(payload: PublicPaymentOutboxRow["payload"]) {
  const record =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? payload
      : {}
  const parsedMethod = publicPaymentMethodSchema.safeParse(record.method)
  const receiptRaw = record.receipt_number ?? record.gateway_tx_id
  const receiptNumber =
    typeof receiptRaw === "string" && receiptRaw.length > 0 ? receiptRaw : "N/A"
  return {
    method: parsedMethod.success ? parsedMethod.data : ("mpesa" as const),
    receiptNumber,
  }
}

async function processOutboxRow(
  row: PublicPaymentOutboxRow,
  deps: Required<
    Pick<
      DrainOutboxDeps,
      "fetchOrder" | "sendConfirmation" | "markSent" | "markRetryOrFailed"
    >
  >,
): Promise<{ ok: boolean; marked?: boolean; persistenceError?: string }> {
  try {
    if (row.event_type === "payment_receipt") {
      const order = await deps.fetchOrder(row.order_id)
      if (!order) {
        throw new Error(`Order ${row.order_id} not found for outbox receipt`)
      }
      const { method, receiptNumber } = readReceiptPayload(row.payload)
      await deps.sendConfirmation(order, { method, receiptNumber })
      const marked = await deps.markSent(row.id, row.attempts)
      return { ok: true, marked }
    }

    if (row.event_type === "late_payment_refund_required") {
      console.error("[SECURITY][OUTBOX] Late payment quarantined for refund", {
        outboxId: row.id,
        orderId: row.order_id,
        attemptId: row.attempt_id,
        gatewayTxId:
          row.payload &&
          typeof row.payload === "object" &&
          !Array.isArray(row.payload)
            ? row.payload.gateway_tx_id
            : null,
        eventType: row.event_type,
      })
      const marked = await deps.markSent(row.id, row.attempts)
      return { ok: true, marked }
    }

    throw new Error(`Unsupported outbox event_type: ${row.event_type}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = row.attempts >= MAX_OUTBOX_ATTEMPTS ? "failed" : "pending"
    const backoffSeconds = Math.min(
      3600,
      30 * 2 ** Math.max(0, row.attempts - 1),
    )
    const nextAttemptAt = new Date(
      Date.now() + backoffSeconds * 1000,
    ).toISOString()
    let persistenceError: string | undefined
    try {
      await deps.markRetryOrFailed(
        row.id,
        status,
        nextAttemptAt,
        message,
        row.attempts,
      )
    } catch (markErr) {
      persistenceError =
        markErr instanceof Error ? markErr.message : String(markErr)
      console.error("[OUTBOX] Failed to record outbox retry/failure", {
        error: markErr,
        context: {
          function: "processOutboxRow",
          outboxId: row.id,
          orderId: row.order_id,
          status,
        },
      })
    }
    console.error("[OUTBOX] Failed to process payment_outbox job", {
      outboxId: row.id,
      orderId: row.order_id,
      attempts: row.attempts,
      nextStatus: status,
      error: message,
    })
    return persistenceError ? { ok: false, persistenceError } : { ok: false }
  }
}

export function drainPaymentOutboxEffect(
  limit = 10,
  deps: DrainOutboxDeps = {},
): Effect.Effect<
  { claimed: number; sent: number; failed: number },
  SupabaseQueryError
> {
  const claim = deps.claimOutbox ?? claimOutboxRows
  const resolvedDeps = {
    fetchOrder: deps.fetchOrder ?? fetchOutboxOrder,
    sendConfirmation: deps.sendConfirmation ?? sendOrderPaymentConfirmation,
    markSent: deps.markSent ?? markOutboxSent,
    markRetryOrFailed: deps.markRetryOrFailed ?? markOutboxRetryOrFailed,
  }

  return Effect.tryPromise({
    try: async () => {
      const rows = await claim(limit)
      let sent = 0
      let failed = 0
      const persistenceErrors: string[] = []
      for (const row of rows) {
        const result = await processOutboxRow(row, resolvedDeps)
        if (result.ok) {
          if (result.marked) sent += 1
          else
            console.warn(
              "[OUTBOX] markSent matched no row; outbox claim lost",
              {
                outboxId: row.id,
                orderId: row.order_id,
              },
            )
        } else {
          failed += 1
        }
        if (result.persistenceError) {
          persistenceErrors.push(result.persistenceError)
        }
      }
      if (persistenceErrors.length > 0) {
        throw new Error(
          `Outbox retry/failure persistence failed: ${persistenceErrors.join("; ")}`,
        )
      }
      return { claimed: rows.length, sent, failed }
    },
    catch: err =>
      new SupabaseQueryError({
        table: "payment_outbox",
        code: "OUTBOX_DRAIN",
        message: err instanceof Error ? err.message : String(err),
      }),
  })
}
