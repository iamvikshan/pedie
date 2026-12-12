import {
  BadRequestError,
  ConflictError,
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
import { SITE_DOMAIN } from "@/config"
import { sendOrderPaymentConfirmation } from "@lib/email/payment-confirmation"
import {
  EmailSendUncertainError,
  sendLatePaymentRefundAlert,
} from "@lib/email/send"
import { createAdminClient } from "@lib/supabase/admin"
import {
  publicClaimPaymentOutboxReturnsSchema,
  publicOrdersRowSchema,
  publicPaymentAttemptsRowSchema,
  publicPaymentMethodSchema,
  publicReserveReceiptResendReturnsSchema,
  publicStartPaymentOutboxAttemptReturnsSchema,
  type PublicOrdersRow,
  type PublicPaymentOutboxRow,
  type PublicReserveReceiptResendReturns,
  type PublicStartPaymentOutboxAttemptReturns,
} from "@schemas/supazod"
import { ownsOrder, resolveOrderCaller } from "./orders"

const RESEND_COOLDOWN_SECONDS = 60
const MAX_CUSTOMER_RESENDS = 3
const MAX_OUTBOX_ATTEMPTS = 5

type OutboxOrderSummary = Pick<
  PublicOrdersRow,
  "id" | "user_id" | "contact_email" | "amount_due_now"
>

export type StartOutboxAttemptResult =
  PublicStartPaymentOutboxAttemptReturns[number]

export type DrainOutboxDeps = {
  claimOutbox?: (limit: number) => Promise<PublicPaymentOutboxRow[]>
  startAttempt?: (
    id: string,
    expectedLeaseAt: string,
  ) => Promise<StartOutboxAttemptResult>
  fetchOrder?: (orderId: string) => Promise<OutboxOrderSummary | null>
  sendConfirmation?: typeof sendOrderPaymentConfirmation
  sendLatePaymentAlert?: (row: PublicPaymentOutboxRow) => Promise<void>
  markSent?: (
    id: string,
    claimAttempts: number,
    expectedLeaseAt: string,
  ) => Promise<boolean>
  markRetryOrFailed?: (
    id: string,
    status: "pending" | "failed",
    nextAttemptAt: string,
    lastError: string,
    claimAttempts: number,
    expectedLeaseAt: string,
  ) => Promise<boolean | void>
}

const receiptOrderSchema = publicOrdersRowSchema.pick({
  id: true,
  user_id: true,
  sid: true,
  status: true,
  contact_email: true,
  amount_due_now: true,
  settled_attempt_id: true,
})

const receiptAttemptSchema = publicPaymentAttemptsRowSchema.pick({
  method: true,
  receipt_number: true,
  gateway_tx_id: true,
})

function fetchOrderForReceipt(orderId: string) {
  const admin = createAdminClient()
  return Effect.gen(function* () {
    const rawOrders = yield* queryEffect(
      "orders",
      admin
        .from("orders")
        .select(
          "id, user_id, sid, status, contact_email, amount_due_now, settled_attempt_id",
        )
        .eq("id", orderId)
        .limit(1),
    )

    const rawOrder = rawOrders[0]
    if (!rawOrder) return null
    const order = receiptOrderSchema.parse(rawOrder)

    let attempt: ReturnType<typeof receiptAttemptSchema.parse> | null = null
    if (order.settled_attempt_id) {
      const rawAttempts = yield* queryEffect(
        "payment_attempts",
        admin
          .from("payment_attempts")
          .select("method, receipt_number, gateway_tx_id")
          .eq("id", order.settled_attempt_id)
          .limit(1),
      )

      const rawAttempt = rawAttempts[0]
      attempt = rawAttempt ? receiptAttemptSchema.parse(rawAttempt) : null
    }

    return { order, attempt }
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

type RawResendReservation = PublicReserveReceiptResendReturns[number]

export type ResendReservation = {
  reservationToken: RawResendReservation["reservation_token"]
  leaseToken: Exclude<RawResendReservation["lease_token"], undefined>
}

export type ResendReceiptDeps = {
  resolveCaller?: typeof resolveOrderCaller
  fetchOrderForReceipt?: typeof fetchOrderForReceipt
  reserveResendSlot?: (
    orderId: string,
    recipient: string,
  ) => Effect.Effect<
    ResendReservation,
    ConflictError | RateLimitError | SupabaseQueryError
  >
  releaseResendSlot?: typeof releaseResendSlot
  sendConfirmation?: typeof sendOrderPaymentConfirmation
}

function reserveResendSlotEffect(
  orderId: string,
  recipient: string,
): Effect.Effect<
  ResendReservation,
  ConflictError | RateLimitError | SupabaseQueryError
> {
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
      ): Effect.Effect<
        ResendReservation,
        ConflictError | RateLimitError | SupabaseQueryError
      > => {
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
          return Effect.succeed({
            reservationToken: reservation.reservation_token ?? null,
            leaseToken: reservation.lease_token ?? null,
          })
        }
        if (reservation.reason === "uncertain_pending") {
          return Effect.fail(
            new ConflictError({
              message:
                "Previous receipt delivery is still pending verification. Please try again later or contact support.",
            }),
          )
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
  | ConflictError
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

    const { reservationToken, leaseToken } = yield* reserveSlot(
      order.id,
      order.contact_email ?? "",
    )

    let shouldRelease = true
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
          { force: true, reservationToken, leaseToken },
        ),
      catch: (err): ConflictError | GatewayError => {
        if (err instanceof ConflictError) {
          shouldRelease = false
          return err
        }
        if (
          err instanceof EmailSendUncertainError &&
          !err.definitiveRejection
        ) {
          shouldRelease = false
        }
        return new GatewayError({
          gateway: "resend",
          message:
            err instanceof Error ? err.message : "Failed to resend receipt",
        })
      },
    }).pipe(
      Effect.tapError(() =>
        shouldRelease
          ? Effect.promise(() => releaseSlot(order.id, reservationToken)).pipe(
              Effect.ignore,
            )
          : Effect.void,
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

async function startOutboxAttempt(
  id: string,
  expectedLeaseAt: string,
): Promise<StartOutboxAttemptResult> {
  return Effect.runPromise(
    validatedRpcEffect(
      async () => {
        const { data, error } = await createAdminClient().rpc(
          "start_payment_outbox_attempt",
          {
            p_outbox_id: id,
            p_expected_lease_at: expectedLeaseAt,
            p_max_attempts: MAX_OUTBOX_ATTEMPTS,
          },
        )
        if (error) throw error
        return data
      },
      "start_payment_outbox_attempt",
      publicStartPaymentOutboxAttemptReturnsSchema,
      "start_payment_outbox_attempt",
    ).pipe(
      Effect.map(
        rows =>
          rows[0] ?? { started: false, attempts: 0, lease_expires_at: null },
      ),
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

async function markOutboxSent(
  id: string,
  claimAttempts: number,
  expectedLeaseAt: string,
): Promise<boolean> {
  const data = await Effect.runPromise(
    queryEffect(
      "payment_outbox",
      createAdminClient()
        .from("payment_outbox")
        .update({
          status: "sent",
          processed_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", id)
        .eq("status", "processing")
        .eq("attempts", claimAttempts)
        .eq("next_attempt_at", expectedLeaseAt)
        .select("id"),
    ),
  )
  return data.length > 0
}

async function markOutboxRetryOrFailed(
  id: string,
  status: "pending" | "failed",
  nextAttemptAt: string,
  lastError: string,
  claimAttempts: number,
  expectedLeaseAt: string,
): Promise<boolean> {
  const data = await Effect.runPromise(
    queryEffect(
      "payment_outbox",
      createAdminClient()
        .from("payment_outbox")
        .update({
          status,
          next_attempt_at: nextAttemptAt,
          last_error: lastError,
        })
        .eq("id", id)
        .eq("status", "processing")
        .eq("attempts", claimAttempts)
        .eq("next_attempt_at", expectedLeaseAt)
        .select("id"),
    ),
  )
  return data.length > 0
}

function readReceiptPayload(payload: PublicPaymentOutboxRow["payload"]) {
  const record =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? payload
      : {}
  const parsedMethod = publicPaymentMethodSchema.safeParse(record.method)
  const receiptRaw = record.receipt_number ?? record.gateway_tx_id
  const receiptNumber =
    typeof receiptRaw === "string" && receiptRaw.length > 0 ? receiptRaw : null
  return {
    method: parsedMethod.success ? parsedMethod.data : ("mpesa" as const),
    receiptNumber,
  }
}

async function defaultSendLatePaymentAlert(
  row: PublicPaymentOutboxRow,
): Promise<void> {
  const gatewayTxId =
    row.payload &&
    typeof row.payload === "object" &&
    !Array.isArray(row.payload) &&
    typeof row.payload.gateway_tx_id === "string"
      ? row.payload.gateway_tx_id
      : "unknown"
  await sendLatePaymentRefundAlert({
    to: `refund-support@${SITE_DOMAIN}`,
    orderId: row.order_id,
    attemptId: row.attempt_id,
    gatewayTxId,
  })
}

async function dispatchOutboxEvent(
  row: PublicPaymentOutboxRow,
  deps: Required<
    Pick<
      DrainOutboxDeps,
      "fetchOrder" | "sendConfirmation" | "sendLatePaymentAlert"
    >
  >,
): Promise<void> {
  if (row.event_type === "payment_receipt") {
    const order = await deps.fetchOrder(row.order_id)
    if (!order) {
      throw new Error(`Order ${row.order_id} not found for outbox receipt`)
    }
    const { method, receiptNumber } = readReceiptPayload(row.payload)
    await deps.sendConfirmation(order, { method, receiptNumber })
    return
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
    await deps.sendLatePaymentAlert(row)
    return
  }

  throw new Error(`Unsupported outbox event_type: ${row.event_type}`)
}

function logLateAlertFailureIfExhausted(
  row: PublicPaymentOutboxRow,
  status: "pending" | "failed",
  claimAttempts: number,
  message: string,
) {
  if (
    status !== "failed" ||
    row.event_type !== "late_payment_refund_required"
  ) {
    return
  }
  console.error(
    "[SECURITY][OUTBOX] Late payment refund alert exhausted retries and moved to failed",
    {
      outboxId: row.id,
      orderId: row.order_id,
      attemptId: row.attempt_id,
      attempts: claimAttempts,
      error: message,
    },
  )
}

async function processOutboxRow(
  row: PublicPaymentOutboxRow,
  deps: Required<
    Pick<
      DrainOutboxDeps,
      | "startAttempt"
      | "fetchOrder"
      | "sendConfirmation"
      | "sendLatePaymentAlert"
      | "markSent"
      | "markRetryOrFailed"
    >
  >,
): Promise<{
  ok: boolean
  skipped?: boolean
  claimLost?: boolean
  marked?: boolean
  persistenceError?: string
  startError?: string
}> {
  let attemptState: StartOutboxAttemptResult
  try {
    attemptState = await deps.startAttempt(row.id, row.next_attempt_at)
  } catch (startErr) {
    const startError =
      startErr instanceof Error ? startErr.message : String(startErr)
    console.error("[OUTBOX] Failed to start outbox attempt lease", {
      error: startErr,
      context: {
        function: "processOutboxRow",
        outboxId: row.id,
        orderId: row.order_id,
      },
    })
    return { ok: false, startError }
  }
  if (!attemptState.started || attemptState.lease_expires_at === null) {
    console.warn("[OUTBOX] Skipping outbox row; attempt lease not started", {
      outboxId: row.id,
      orderId: row.order_id,
      attempts: attemptState.attempts,
    })
    return { ok: true, skipped: true }
  }

  const claimAttempts = attemptState.attempts
  const leaseExpiresAt = attemptState.lease_expires_at

  try {
    await dispatchOutboxEvent(row, deps)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = claimAttempts >= MAX_OUTBOX_ATTEMPTS ? "failed" : "pending"
    const backoffSeconds = Math.min(
      3600,
      30 * 2 ** Math.max(0, claimAttempts - 1),
    )
    const nextAttemptAt = new Date(
      Date.now() + backoffSeconds * 1000,
    ).toISOString()
    let persistenceError: string | undefined
    let claimLost = false
    try {
      const marked = await deps.markRetryOrFailed(
        row.id,
        status,
        nextAttemptAt,
        message,
        claimAttempts,
        leaseExpiresAt,
      )
      if (marked === false) {
        claimLost = true
        console.warn(
          "[OUTBOX] markRetryOrFailed matched no row; outbox claim lost",
          {
            outboxId: row.id,
            orderId: row.order_id,
            attemptCount: claimAttempts,
          },
        )
      }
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
    if (claimLost) {
      return { ok: false, claimLost: true }
    }
    logLateAlertFailureIfExhausted(row, status, claimAttempts, message)
    console.error("[OUTBOX] Failed to process payment_outbox job", {
      outboxId: row.id,
      orderId: row.order_id,
      attempts: claimAttempts,
      nextStatus: status,
      error: message,
    })
    return persistenceError !== undefined
      ? { ok: false, persistenceError }
      : { ok: false }
  }

  try {
    const marked = await deps.markSent(row.id, claimAttempts, leaseExpiresAt)
    return { ok: true, marked }
  } catch (markSentErr) {
    const persistenceError =
      markSentErr instanceof Error ? markSentErr.message : String(markSentErr)
    console.error("[OUTBOX] Failed to mark outbox row sent", {
      error: markSentErr,
      context: {
        function: "processOutboxRow",
        outboxId: row.id,
        orderId: row.order_id,
      },
    })
    return { ok: true, marked: false, persistenceError }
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
    startAttempt: deps.startAttempt ?? startOutboxAttempt,
    fetchOrder: deps.fetchOrder ?? fetchOutboxOrder,
    sendConfirmation: deps.sendConfirmation ?? sendOrderPaymentConfirmation,
    sendLatePaymentAlert:
      deps.sendLatePaymentAlert ?? defaultSendLatePaymentAlert,
    markSent: deps.markSent ?? markOutboxSent,
    markRetryOrFailed: deps.markRetryOrFailed ?? markOutboxRetryOrFailed,
  }

  return Effect.tryPromise({
    try: async () => {
      const rows = await claim(limit)
      let sent = 0
      let failed = 0
      const persistenceErrors: string[] = []
      const startErrors: string[] = []
      for (const row of rows) {
        const result = await processOutboxRow(row, resolvedDeps)
        if (result.skipped || result.claimLost) continue
        if (result.ok) {
          if (result.marked) sent += 1
          else if (result.persistenceError === undefined)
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
        if (result.persistenceError !== undefined) {
          persistenceErrors.push(result.persistenceError)
        }
        if (result.startError !== undefined) {
          startErrors.push(result.startError)
        }
      }
      const errors: string[] = []
      if (persistenceErrors.length > 0) {
        errors.push(
          `Outbox persistence failed: ${persistenceErrors.join("; ")}`,
        )
      }
      if (startErrors.length > 0) {
        errors.push(
          `${startErrors.length} outbox attempt start(s) failed: ${startErrors.join("; ")}`,
        )
      }
      if (errors.length > 0) {
        throw new Error(errors.join(" | "))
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

export function requeueFailedLatePaymentAlertsEffect(
  limit = 50,
): Effect.Effect<number, SupabaseQueryError> {
  const admin = createAdminClient()
  return queryEffect(
    "payment_outbox",
    admin
      .from("payment_outbox")
      .select("id")
      .eq("event_type", "late_payment_refund_required")
      .eq("status", "failed")
      .order("created_at", { ascending: true })
      .limit(limit),
  ).pipe(
    Effect.flatMap(rows => {
      if (rows.length === 0) return Effect.succeed(0)
      const ids = rows.map(row => row.id)
      return queryEffect(
        "payment_outbox",
        admin
          .from("payment_outbox")
          .update({
            status: "pending",
            attempts: 0,
            next_attempt_at: new Date().toISOString(),
            last_error: null,
          })
          .in("id", ids)
          .eq("status", "failed")
          .select("id"),
      ).pipe(Effect.map(updated => updated.length))
    }),
    Effect.catchTag("NotFoundError", () => Effect.succeed(0)),
  )
}
