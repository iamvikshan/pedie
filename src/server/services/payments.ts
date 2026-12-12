import net from "node:net"
import {
  MPESA_API_URL,
  MPESA_ENABLED,
  PAYPAL_API_URL,
  PAYPAL_ENABLED,
} from "@/config"
import { resolveServerEnvironment } from "@/config/environment"
import { getOrderById, getOrderByPaymentRef } from "@/lib/data/orders"
import type { Database, Json } from "@app-types/supabase"
import {
  type AdminSupabaseClient,
  BadRequestError,
  ConflictError,
  Effect,
  ForbiddenError,
  GatewayError,
  NotFoundError,
  queryEffect,
  RateLimitError,
  RateLimiterService,
  type RateLimitWindow,
  rpcEffect,
  ServiceUnavailableError,
  SupabaseAdmin,
  SupabaseQueryError,
  UnauthorizedError,
  validatedRpcEffect,
  ValidationError,
} from "@lib/effect"
import {
  initiateSTKPush,
  parseCallback,
  querySTKStatus,
  type STKCallback,
} from "@lib/payments/mpesa"
import {
  capturePayPalPayment,
  createPayPalOrder,
  getApprovalUrl,
  getPayPalAccessToken,
  verifyPayPalWebhookSignature,
} from "@lib/payments/paypal"
import { createRateLimiter } from "@lib/security/rateLimit"
import { createAdminClient } from "@lib/supabase/admin"
import type { paypalWebhookSchema } from "@schemas/payment"
import {
  publicOrdersRowSchema,
  publicSettlePaymentAttemptReturnsSchema,
  type PublicOrdersRow,
  type PublicPaymentAttemptsRow,
  publicPaymentAttemptsRowSchema,
  type z,
} from "@schemas/supazod"
import {
  getOrderCallerKey,
  ownsOrder,
  resolveOrderCaller,
  type OrderCaller,
} from "./orders"

const paypalRateLimiter = createRateLimiter("paypal-create", {
  requests: 5,
  window: "1 m",
})

const mpesaRateLimiter = createRateLimiter("mpesa-stkpush", {
  requests: 3,
  window: "1 m",
})

export type SettlePaymentAttemptInput = {
  gatewayTxId: string
  method: PublicPaymentAttemptsRow["method"]
  receiptNumber: string | null
  rawPayload: Json
  orderId: string
  verifiedOrderBinding?: boolean
  collectedAmount?: number | undefined
  forceQuarantine?: boolean
}

export type PaymentAttemptInit =
  Database["public"]["Functions"]["init_payment_attempt"]["Args"]

export type PaymentServiceDeps = {
  resolveOrderCaller?: typeof resolveOrderCaller
  getOrderById?: typeof getOrderById
  getOrderByPaymentRef?: typeof getOrderByPaymentRef
  createPayPalOrder?: typeof createPayPalOrder
  capturePayPalPayment?: typeof capturePayPalPayment
  fetchPayPalAttempts?: (
    orderId: string,
  ) => Promise<
    readonly Pick<PublicPaymentAttemptsRow, "id" | "gateway_tx_id">[]
  >
  settlePayPalCapture?: (
    input: SettlePaymentAttemptInput,
  ) => Promise<
    | Pick<
        Database["public"]["Functions"]["settle_payment_attempt"]["Returns"][number],
        "outcome" | "order_status"
      >
    | { code: string; message: string }
    | null
  >
  initiateSTKPush?: typeof initiateSTKPush
  querySTKStatus?: typeof querySTKStatus
  fetchOrderRow?: (orderId: string) => Promise<{
    data: unknown
    error: { code: string; message: string } | null
  }>
  initPaymentAttempt?: (input: PaymentAttemptInit) => Promise<{
    data: string | null
    error: { code: string; message: string } | null
  }>
  completePaymentAttempt?: (
    attemptId: string,
    gatewayTxId: string,
  ) => Promise<{ error: { code: string; message: string } | null }>
  markAttemptDispatchInProgress?: (
    attemptId: string,
  ) => Promise<{ error: { code: string; message: string } | null }>
  markAttemptReconciliationRequired?: (
    attemptId: string,
    checkoutRequestId: string,
  ) => Promise<void>
  failPaymentAttempt?: (
    attemptId: string,
  ) => Promise<{ error: { code: string; message: string } | null }>
  verifyWebhookSignature?: typeof verifyPayPalWebhookSignature
  fetchPayPalOrderReference?: (
    paypalOrderId: string,
  ) => Promise<string | undefined>
  settlePaymentAttempt?: (input: SettlePaymentAttemptInput) => Promise<{
    code: string
    message: string
  } | null>
  findOpenMpesaAttempt?: (
    orderId: string,
    checkoutRequestId: string,
  ) => Promise<string | null>
  recordUnmatchedCallback?: (input: {
    checkoutRequestId: string
    receiptNumber: string | null
    amount: number | undefined
    rawPayload: Json
  }) => Promise<void>
  rateLimiter?: { limit: (key: string) => Promise<{ success: boolean }> }
  mpesaEnabled?: boolean
  validateMpesaConfig?: boolean
  paypalEnabled?: boolean
}

const AMOUNT_TOLERANCE_USD = 0.5
const TERMINAL_STATES = new Set([
  "processing",
  "fulfilled",
  "cancelled",
  "refunded",
  "paid_refund_required",
])
const SAFARICOM_IP_RANGES = ["196.201.214.", "196.201.212.", "196.201.213."]

type OrderCaptureInfo = Pick<
  PublicOrdersRow,
  | "id"
  | "user_id"
  | "sid"
  | "contact_email"
  | "amount_due_now"
  | "gateway_amount"
  | "status"
> & {
  gateway_transaction_id: string | null
  gateway_currency?: string | null
}

type CaptureOutcome =
  | { ok: true; captureId: string | undefined; status: string }
  | { ok: false; error: string }

export function checkCaptureBinding(
  order: { id: string; gateway_transaction_id: string | null },
  result: {
    purchase_units?: { reference_id?: string; invoice_id?: string }[]
  },
  gatewayTxId: string,
  attempts?: readonly Pick<PublicPaymentAttemptsRow, "id" | "gateway_tx_id">[],
): CaptureOutcome | null {
  const referenceId = result.purchase_units?.[0]?.reference_id
  if (referenceId && referenceId !== order.id) {
    console.error("[SECURITY] PayPal capture reference ID mismatch", {
      orderId: order.id,
      paypalReferenceId: referenceId,
    })
    return { ok: false, error: "reference_mismatch" }
  }

  if (attempts) {
    const invoiceId = result.purchase_units?.[0]?.invoice_id
    const matchesAttempt = attempts.some(
      attempt =>
        attempt.gateway_tx_id === gatewayTxId ||
        (invoiceId !== undefined &&
          attempt.gateway_tx_id === null &&
          attempt.id === invoiceId),
    )
    if (!matchesAttempt) {
      console.error("[SECURITY] PayPal capture transaction ID mismatch", {
        orderId: order.id,
        expectedTxId: order.gateway_transaction_id,
        receivedTxId: gatewayTxId,
      })
      return { ok: false, error: "transaction_mismatch" }
    }
    return null
  }

  if (
    order.gateway_transaction_id &&
    order.gateway_transaction_id !== gatewayTxId
  ) {
    console.error("[SECURITY] PayPal capture transaction ID mismatch", {
      orderId: order.id,
      expectedTxId: order.gateway_transaction_id,
      receivedTxId: gatewayTxId,
    })
    return { ok: false, error: "transaction_mismatch" }
  }

  return null
}

function extractCaptureDetails(result: {
  purchase_units?: {
    payments?: {
      captures?: {
        id?: string
        amount?: { currency_code?: string; value?: string }
      }[]
    }
  }[]
}): {
  captureId: string | undefined
  captureValue: string | undefined
  captureCurrency: string | undefined
} {
  const firstCapture = result.purchase_units?.[0]?.payments?.captures?.[0]
  return {
    captureId: firstCapture?.id,
    captureValue: firstCapture?.amount?.value,
    captureCurrency: firstCapture?.amount?.currency_code,
  }
}

async function fetchPaypalAttemptBindings(
  orderId: string,
  customFetcher?: PaymentServiceDeps["fetchPayPalAttempts"],
): Promise<
  | {
      ok: true
      attempts:
        | readonly Pick<PublicPaymentAttemptsRow, "id" | "gateway_tx_id">[]
        | undefined
    }
  | { ok: false }
> {
  if (customFetcher) {
    return { ok: true, attempts: await customFetcher(orderId) }
  }
  const attemptQuery = await Effect.runPromise(
    queryEffect(
      "payment_attempts",
      createAdminClient()
        .from("payment_attempts")
        .select("id, gateway_tx_id")
        .eq("order_id", orderId)
        .eq("method", "paypal"),
    ).pipe(
      Effect.flatMap(rows => {
        const parsed = paypalAttemptBindingSchema.safeParse(rows)
        if (!parsed.success) {
          return Effect.logError(
            "PayPal attempt lookup payload validation failed",
          ).pipe(
            Effect.annotateLogs({
              orderId,
              issues: parsed.error.issues.map(i => i.message).join("; "),
            }),
            Effect.flatMap(() =>
              Effect.fail(
                new ValidationError({
                  schema: "paypal_attempt_binding",
                  message:
                    parsed.error.issues[0]?.message ?? "Invalid attempt rows",
                  input: rows,
                }),
              ),
            ),
          )
        }
        return Effect.succeed({
          ok: true as const,
          attempts: parsed.data.length > 0 ? parsed.data : undefined,
        })
      }),
      Effect.catchTag("NotFoundError", () =>
        Effect.succeed({ ok: true as const, attempts: undefined }),
      ),
      Effect.catchTags({
        SupabaseQueryError: e =>
          Effect.succeed({ ok: false as const, error: e }),
        ValidationError: e => Effect.succeed({ ok: false as const, error: e }),
      }),
    ),
  )
  if (!attemptQuery.ok) {
    console.error("Failed to load PayPal payment attempts", {
      error: attemptQuery.error,
      context: { function: "processCapture", orderId },
    })
    return { ok: false }
  }
  return { ok: true, attempts: attemptQuery.attempts }
}

function parseFiniteCaptureAmount(
  captureValue: string | undefined,
): number | undefined {
  if (typeof captureValue !== "string") return undefined
  const trimmed = captureValue.trim()
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return undefined
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

async function settlePaypalCaptureAttempt(
  deps: PaymentServiceDeps,
  input: {
    gatewayTxId: string
    receiptNumber: string | null
    rawPayload: Json
    orderId: string
    collectedAmount: number | undefined
    forceQuarantine: boolean
  },
) {
  const payload: SettlePaymentAttemptInput = {
    gatewayTxId: input.gatewayTxId,
    method: "paypal",
    receiptNumber: input.receiptNumber,
    rawPayload: input.rawPayload,
    orderId: input.orderId,
    forceQuarantine: input.forceQuarantine,
    ...(input.collectedAmount !== undefined
      ? { collectedAmount: input.collectedAmount }
      : {}),
  }
  if (deps.settlePayPalCapture) return await deps.settlePayPalCapture(payload)
  return await Effect.runPromise(
    settlePaymentAttemptEffect(createAdminClient(), payload).pipe(
      Effect.map(rows => rows[0]),
      Effect.catchTags({
        SupabaseRPCError: e =>
          Effect.succeed({ code: e.code, message: e.message }),
        ValidationError: e =>
          Effect.succeed({ code: "VALIDATION_ERROR", message: e.message }),
      }),
    ),
  )
}

function validateCaptureAmountAndCurrency(
  order: OrderCaptureInfo,
  captureValue: string | undefined,
  captureCurrency: string | undefined,
) {
  const expectedUsd = order.gateway_amount ?? 0
  const expectedCurrency = (order.gateway_currency ?? "USD").toUpperCase()
  const collectedAmount = parseFiniteCaptureAmount(captureValue)
  const receivedCurrency =
    typeof captureCurrency === "string"
      ? captureCurrency.trim().toUpperCase()
      : undefined
  const amountValid =
    collectedAmount !== undefined &&
    collectedAmount > 0 &&
    Math.abs(collectedAmount - expectedUsd) <= AMOUNT_TOLERANCE_USD
  const currencyValid =
    Boolean(receivedCurrency) && receivedCurrency === expectedCurrency
  const validationFailed = !amountValid || !currencyValid

  if (validationFailed) {
    console.error("[SECURITY] PayPal capture amount/currency mismatch", {
      orderId: order.id,
      expectedAmount: expectedUsd,
      expectedCurrency,
      receivedValue: captureValue,
      receivedCurrency: captureCurrency,
    })
  }

  return { collectedAmount, validationFailed }
}

async function processCapture(
  order: OrderCaptureInfo,
  result: {
    purchase_units?: {
      reference_id?: string
      invoice_id?: string
      payments?: {
        captures?: {
          id?: string
          amount?: { currency_code?: string; value?: string }
        }[]
      }
    }[]
    status: string
  },
  gatewayTxId: string,
  deps: PaymentServiceDeps = {},
): Promise<CaptureOutcome> {
  const attemptResult = await fetchPaypalAttemptBindings(
    order.id,
    deps.fetchPayPalAttempts,
  )
  if (!attemptResult.ok) {
    return { ok: false, error: "capture_persistence_failed" }
  }
  const attempts = attemptResult.attempts

  const bindingCheck = checkCaptureBinding(order, result, gatewayTxId, attempts)
  if (bindingCheck) return bindingCheck

  if (result.status !== "COMPLETED") {
    return { ok: false, error: "payment_not_completed" }
  }

  const { captureId, captureValue, captureCurrency } =
    extractCaptureDetails(result)
  const { collectedAmount, validationFailed } =
    validateCaptureAmountAndCurrency(order, captureValue, captureCurrency)

  const settlement = await settlePaypalCaptureAttempt(deps, {
    gatewayTxId,
    receiptNumber: captureId ?? null,
    rawPayload: result as Json,
    orderId: order.id,
    collectedAmount,
    forceQuarantine: validationFailed,
  })

  if (!settlement || !("outcome" in settlement)) {
    console.error("PayPal capture state persistence failed", {
      error: settlement,
      context: { function: "processCapture", orderId: order.id },
    })
    return { ok: false, error: "capture_persistence_failed" }
  }

  if (
    settlement.outcome === "quarantined_refund_required" ||
    settlement.order_status === "paid_refund_required"
  ) {
    return { ok: false, error: "refund_required" }
  }
  if (!["settled", "already_settled"].includes(settlement.outcome))
    return { ok: false, error: "capture_persistence_failed" }
  return { ok: true, captureId, status: result.status }
}

function getAdminClientEffect(): Effect.Effect<AdminSupabaseClient> {
  return Effect.serviceOption(SupabaseAdmin).pipe(
    Effect.map(opt =>
      opt._tag === "Some" ? opt.value() : createAdminClient(),
    ),
  )
}

function checkRateLimitEffect(
  prefix: string,
  key: string,
  requests: number,
  window: RateLimitWindow,
  fallbackLimiter: { limit: (k: string) => Promise<{ success: boolean }> },
  hasCustomLimiter: boolean,
): Effect.Effect<void, RateLimitError | ServiceUnavailableError> {
  const runFallback = () =>
    Effect.tryPromise({
      try: () => fallbackLimiter.limit(key),
      catch: err => {
        console.error("Rate limiter infrastructure failure", {
          error: err,
          context: { function: "checkRateLimitEffect", prefix },
        })
        return new ServiceUnavailableError({
          message: "Rate limiting temporarily unavailable",
        })
      },
    }).pipe(
      Effect.flatMap(({ success }) =>
        success
          ? Effect.void
          : Effect.fail(new RateLimitError({ message: "Too many requests" })),
      ),
    )

  if (hasCustomLimiter) {
    return runFallback()
  }

  return Effect.serviceOption(RateLimiterService).pipe(
    Effect.flatMap(opt =>
      opt._tag === "Some"
        ? opt.value.limit(prefix, key, requests, window)
        : runFallback(),
    ),
  )
}

function resolveAuthorizedCallerEffect(
  rateLimitConfig: {
    prefix: string
    requests: number
    window: RateLimitWindow
    fallback: { limit: (key: string) => Promise<{ success: boolean }> }
    custom?: { limit: (key: string) => Promise<{ success: boolean }> }
  },
  resolveCaller: typeof resolveOrderCaller = resolveOrderCaller,
): Effect.Effect<
  OrderCaller,
  | UnauthorizedError
  | RateLimitError
  | ServiceUnavailableError
  | SupabaseQueryError
> {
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
    const rateLimitKey = getOrderCallerKey(caller)
    if (!rateLimitKey) {
      return yield* Effect.fail(
        new UnauthorizedError({ message: "Unauthorized" }),
      )
    }
    yield* checkRateLimitEffect(
      rateLimitConfig.prefix,
      rateLimitKey,
      rateLimitConfig.requests,
      rateLimitConfig.window,
      rateLimitConfig.custom ?? rateLimitConfig.fallback,
      Boolean(rateLimitConfig.custom),
    )
    return caller
  })
}

async function unwrapRpc<T>(
  promise: PromiseLike<
    | { data: T; error: null }
    | { data: null; error: { code?: string; message: string } }
  >,
): Promise<T> {
  const res = await promise
  if (res.error) throw res.error
  return res.data
}

function initAttemptEffect(
  deps: Pick<PaymentServiceDeps, "initPaymentAttempt">,
  input: PaymentAttemptInit,
) {
  return Effect.gen(function* () {
    const adminClient = yield* getAdminClientEffect()
    const initAttempt =
      deps.initPaymentAttempt ??
      ((params: PaymentAttemptInit) =>
        Effect.runPromise(
          rpcEffect(
            () => unwrapRpc(adminClient.rpc("init_payment_attempt", params)),
            "init_payment_attempt",
          ).pipe(
            Effect.map(data => ({ data, error: null })),
            Effect.catchTag("SupabaseRPCError", e =>
              Effect.succeed({
                data: null,
                error: { code: e.code, message: e.message },
              }),
            ),
          ),
        ))

    return yield* Effect.tryPromise({
      try: () => initAttempt(input),
      catch: err =>
        new SupabaseQueryError({
          table: "payment_attempts",
          code: "UNKNOWN",
          message: String(err),
        }),
    }).pipe(
      Effect.flatMap(
        ({
          data: attemptId,
          error,
        }): Effect.Effect<
          string,
          BadRequestError | ConflictError | NotFoundError | SupabaseQueryError
        > => {
          if (!error && attemptId) {
            return Effect.succeed(attemptId)
          }
          const code = error?.code ?? "INIT_FAILED"
          const message =
            error?.message ?? "Failed to initialize payment attempt"
          if (code === "PM001") {
            return Effect.fail(
              new ConflictError({
                message:
                  "A payment is already in progress for this order. Please wait a moment and try again.",
              }),
            )
          }
          if (code === "PM002") {
            return Effect.fail(
              new ConflictError({
                message:
                  "This checkout session has expired. Please start a new checkout.",
              }),
            )
          }
          if (code === "PM003") {
            return Effect.fail(
              new ConflictError({
                message: "This order has already been paid or closed.",
              }),
            )
          }
          if (code === "22023") {
            return Effect.fail(new BadRequestError({ message }))
          }
          if (code === "P0002") {
            return Effect.fail(
              new NotFoundError({
                resource: "Order",
                identifier: input.p_order_id,
              }),
            )
          }
          return Effect.fail(
            new SupabaseQueryError({
              table: "payment_attempts",
              code,
              message,
            }),
          )
        },
      ),
    )
  })
}

function failAttemptSilently(
  deps: Pick<PaymentServiceDeps, "failPaymentAttempt">,
  attemptId: string,
) {
  return Effect.gen(function* () {
    const adminClient = yield* getAdminClientEffect()
    const failAttempt =
      deps.failPaymentAttempt ??
      ((id: string) =>
        Effect.runPromise(
          rpcEffect(
            () =>
              unwrapRpc(
                adminClient.rpc("fail_payment_attempt", {
                  p_attempt_id: id,
                }),
              ),
            "fail_payment_attempt",
          ).pipe(
            Effect.as({ error: null }),
            Effect.catchTag("SupabaseRPCError", e =>
              Effect.succeed({ error: { code: e.code, message: e.message } }),
            ),
          ),
        ))

    return yield* Effect.tryPromise({
      try: () => failAttempt(attemptId),
      catch: err => new BadRequestError({ message: String(err) }),
    }).pipe(
      Effect.tap(res =>
        res.error
          ? Effect.sync(() => {
              // INTENTIONAL: gateway failure takes precedence over attempt cleanup
              console.warn("Failed to mark payment attempt failed", {
                attemptId,
                error: res.error,
              })
            })
          : Effect.void,
      ),
      Effect.tapError(error =>
        Effect.sync(() => {
          // INTENTIONAL: gateway failure takes precedence over attempt cleanup
          console.warn("Failed to mark payment attempt failed", {
            attemptId,
            error,
          })
        }),
      ),
      Effect.ignore,
    )
  })
}

const COMPLETE_ATTEMPT_BACKOFF_MS = [150, 300]

function completeAttemptEffect(
  deps: Pick<PaymentServiceDeps, "completePaymentAttempt">,
  attemptId: string,
  gatewayTxId: string,
) {
  return Effect.gen(function* () {
    const adminClient = yield* getAdminClientEffect()
    const completeAttempt =
      deps.completePaymentAttempt ??
      ((id: string, txId: string) =>
        Effect.runPromise(
          rpcEffect(
            () =>
              unwrapRpc(
                adminClient.rpc("complete_payment_attempt", {
                  p_attempt_id: id,
                  p_gateway_tx_id: txId,
                }),
              ),
            "complete_payment_attempt",
          ).pipe(
            Effect.as({ error: null }),
            Effect.catchTag("SupabaseRPCError", e =>
              Effect.succeed({ error: { code: e.code, message: e.message } }),
            ),
          ),
        ))

    for (
      let attempt = 0;
      attempt <= COMPLETE_ATTEMPT_BACKOFF_MS.length;
      attempt++
    ) {
      const outcome = yield* Effect.tryPromise({
        try: () => completeAttempt(attemptId, gatewayTxId),
        catch: err =>
          new SupabaseQueryError({
            table: "payment_attempts",
            code: "UNKNOWN",
            message: String(err),
          }),
      }).pipe(
        Effect.catchTag("SupabaseQueryError", e =>
          Effect.succeed({
            error: { code: e.code, message: e.message },
          }),
        ),
      )

      if (!outcome.error) {
        return outcome
      }

      const delayMs = COMPLETE_ATTEMPT_BACKOFF_MS[attempt]
      if (delayMs === undefined) {
        return outcome
      }
      yield* Effect.sleep(`${delayMs} millis`)
    }

    return { error: { code: "UNKNOWN", message: "Complete attempt failed" } }
  })
}

export function createPayPalCheckoutEffect(
  orderId: string,
  deps: PaymentServiceDeps = {},
): Effect.Effect<
  { paypal_order_id: string; approval_url: string; status: string },
  | BadRequestError
  | ConflictError
  | GatewayError
  | NotFoundError
  | RateLimitError
  | ServiceUnavailableError
  | SupabaseQueryError
  | UnauthorizedError
> {
  if (!(deps.paypalEnabled ?? PAYPAL_ENABLED)) {
    return Effect.fail(
      new ServiceUnavailableError({
        message: "PayPal payments are temporarily unavailable.",
      }),
    )
  }

  return Effect.gen(function* () {
    const caller = yield* resolveAuthorizedCallerEffect(
      {
        prefix: "paypal-create",
        requests: 5,
        window: "1 m",
        fallback: paypalRateLimiter,
        ...(deps.rateLimiter ? { custom: deps.rateLimiter } : {}),
      },
      deps.resolveOrderCaller ?? resolveOrderCaller,
    )
    const fetchOrderById = deps.getOrderById ?? getOrderById
    const createGatewayOrder = deps.createPayPalOrder ?? createPayPalOrder
    const order = yield* Effect.tryPromise({
      try: () => fetchOrderById(orderId),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })

    if (!order || !ownsOrder(order, caller)) {
      return yield* Effect.fail(
        new BadRequestError({ message: "Order not available" }),
      )
    }
    if (order.status !== "payment_due") {
      return yield* Effect.fail(
        new BadRequestError({ message: "Order is not in payment_due status" }),
      )
    }

    const gatewayAmount = order.gateway_amount
    if (!gatewayAmount || gatewayAmount <= 0) {
      return yield* Effect.fail(
        new BadRequestError({
          message: "Order deposit amount must be positive",
        }),
      )
    }

    const attemptId = yield* initAttemptEffect(deps, {
      p_order_id: orderId,
      p_method: "paypal",
      p_amount: gatewayAmount,
      p_currency: order.gateway_currency ?? "USD",
    })

    const paypalOrder = yield* Effect.tryPromise({
      try: () => createGatewayOrder({ gatewayAmount, orderId, attemptId }),
      catch: err =>
        new GatewayError({
          gateway: "paypal",
          message:
            err instanceof Error
              ? err.message
              : "Failed to create PayPal order",
        }),
    }).pipe(Effect.tapError(() => failAttemptSilently(deps, attemptId)))

    const approvalUrl = paypalOrder.id ? getApprovalUrl(paypalOrder) : null
    if (!approvalUrl || !paypalOrder.id.trim()) {
      yield* failAttemptSilently(deps, attemptId)
      return yield* Effect.fail(
        new GatewayError({
          gateway: "paypal",
          message: "Missing PayPal order ID or approval URL",
        }),
      )
    }

    const { error: persistenceError } = yield* completeAttemptEffect(
      deps,
      attemptId,
      paypalOrder.id,
    )

    if (persistenceError) {
      return yield* Effect.fail(
        new SupabaseQueryError({
          table: "payment_attempts",
          code: persistenceError.code,
          message: persistenceError.message,
        }),
      )
    }

    return {
      paypal_order_id: paypalOrder.id,
      approval_url: approvalUrl,
      status: paypalOrder.status,
    }
  })
}

export async function capturePayPalRedirectUrl(
  requestUrl: string,
  token: string,
  orderId: string,
  deps: PaymentServiceDeps = {},
): Promise<string> {
  try {
    const resolveCaller = deps.resolveOrderCaller ?? resolveOrderCaller
    const fetchOrder = deps.getOrderById ?? getOrderById
    const fetchOrderByRef = deps.getOrderByPaymentRef ?? getOrderByPaymentRef
    const captureGateway = deps.capturePayPalPayment ?? capturePayPalPayment
    const caller = await resolveCaller()
    let order: OrderCaptureInfo | null = await fetchOrder(orderId)
    if (!order || !ownsOrder(order, caller)) {
      const refOrder = await fetchOrderByRef(token)
      if (refOrder?.id === orderId) {
        order = refOrder
      }
    }
    if (!order) {
      return new URL("/checkout?error=order_not_found", requestUrl).toString()
    }
    const result = await captureGateway(token)
    const outcome = await processCapture(order, result, token, deps)
    if (!outcome.ok) {
      if (outcome.error === "refund_required")
        return new URL(
          `/checkout/refund-required?orderId=${encodeURIComponent(orderId)}`,
          requestUrl,
        ).toString()
      return new URL(`/checkout?error=${outcome.error}`, requestUrl).toString()
    }
    return new URL(
      `/checkout/confirmation?orderId=${orderId}`,
      requestUrl,
    ).toString()
  } catch (error) {
    console.error("PayPal redirect capture failed:", {
      error,
      context: { function: "capturePayPalRedirectUrl", orderId },
    })
    return new URL("/checkout?error=payment_failed", requestUrl).toString()
  }
}

export function capturePayPalApiEffect(
  paypalOrderId: string,
  orderId: string,
  deps: PaymentServiceDeps = {},
): Effect.Effect<
  { success: true; captureId?: string; status: string },
  | BadRequestError
  | ConflictError
  | GatewayError
  | NotFoundError
  | SupabaseQueryError
> {
  const resolveCaller = deps.resolveOrderCaller ?? resolveOrderCaller
  const fetchOrder = deps.getOrderById ?? getOrderById
  const captureGateway = deps.capturePayPalPayment ?? capturePayPalPayment
  return Effect.gen(function* () {
    const [caller, fetchedOrder] = yield* Effect.tryPromise({
      try: () => Promise.all([resolveCaller(), fetchOrder(orderId)]),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })

    const order = fetchedOrder
    if (!order || !ownsOrder(order, caller)) {
      return yield* Effect.fail(
        new NotFoundError({ resource: "Order", identifier: orderId }),
      )
    }

    const result = yield* Effect.tryPromise({
      try: () => captureGateway(paypalOrderId),
      catch: err =>
        new GatewayError({
          gateway: "paypal",
          message:
            err instanceof Error
              ? err.message
              : "Failed to capture PayPal payment",
        }),
    })

    const outcome = yield* Effect.tryPromise({
      try: () => processCapture(order, result, paypalOrderId, deps),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "CAPTURE_PERSIST",
          message: String(err),
        }),
    })

    if (!outcome.ok) {
      console.error("[SECURITY] PayPal API capture failed", {
        orderId,
        error: outcome.error,
      })
      if (outcome.error === "refund_required") {
        return yield* Effect.fail(new ConflictError({ message: outcome.error }))
      }
      return yield* Effect.fail(new BadRequestError({ message: outcome.error }))
    }

    return {
      success: true as const,
      status: outcome.status,
      ...(outcome.captureId !== undefined
        ? { captureId: outcome.captureId }
        : {}),
    }
  })
}

function isPrivateIpv4(ip: string): boolean {
  if (
    ip === "0.0.0.0" ||
    ip.startsWith("127.") ||
    ip.startsWith("10.") ||
    ip.startsWith("169.254.") ||
    ip.startsWith("192.168.")
  ) {
    return true
  }
  const m = /^172\.(\d+)\./.exec(ip)
  if (m) {
    const second = Number(m[1])
    if (second >= 16 && second <= 31) return true
  }
  return false
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "")
  if (lower === "localhost" || lower.endsWith(".local")) {
    return true
  }
  if (net.isIPv4(lower)) {
    return isPrivateIpv4(lower)
  }
  if (net.isIPv6(lower)) {
    if (lower === "::1" || lower === "::") return true
    if (/^f[cd][0-9a-f]{2}:/.test(lower)) return true
    if (/^fe[89ab][0-9a-f]:/.test(lower)) return true
    if (lower.startsWith("::ffff:")) {
      const mapped = lower.slice("::ffff:".length)
      if (net.isIPv4(mapped)) return isPrivateIpv4(mapped)
      const hexPair = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(mapped)
      if (hexPair) {
        const hi = Number.parseInt(hexPair[1] ?? "0", 16)
        const lo = Number.parseInt(hexPair[2] ?? "0", 16)
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`
        return isPrivateIpv4(ipv4)
      }
    }
  }
  return false
}

function validateMpesaApiUrl(isProd: boolean): string | null {
  const envUrl = process.env.MPESA_API_URL?.trim()
  const rawApiUrl = envUrl && envUrl.length > 0 ? envUrl : MPESA_API_URL
  try {
    const parsed = new URL(rawApiUrl)
    if (parsed.protocol !== "https:") {
      return "MPESA_API_URL must use HTTPS"
    }
    const host = parsed.hostname.toLowerCase()
    if (isProd && host === "sandbox.safaricom.co.ke") {
      return "MPESA_API_URL cannot point to sandbox in production"
    }
    if (!isProd && host === "api.safaricom.co.ke") {
      return "MPESA_API_URL cannot point to production outside production"
    }
    return null
  } catch (error) {
    // INTENTIONAL: malformed URL string is surfaced as a config validation failure
    console.warn("Invalid MPESA_API_URL", { error })
    return "MPESA_API_URL is not a valid URL"
  }
}

function validateMpesaCallbackUrl(): string | null {
  const rawCallbackUrl = process.env.MPESA_CALLBACK_URL?.trim()
  if (!rawCallbackUrl) return "MPESA_CALLBACK_URL is missing"
  try {
    const parsed = new URL(rawCallbackUrl)
    if (parsed.protocol !== "https:") {
      return "MPESA_CALLBACK_URL must use HTTPS"
    }
    if (isPrivateOrLocalHostname(parsed.hostname)) {
      return "MPESA_CALLBACK_URL must be a public hostname"
    }
    return null
  } catch (error) {
    // INTENTIONAL: malformed URL string is surfaced as a config validation failure
    console.warn("Invalid MPESA_CALLBACK_URL", { error })
    return "MPESA_CALLBACK_URL is not a valid URL"
  }
}

function validateMpesaCredentials(isProd: boolean): string | null {
  const key = process.env.MPESA_CONSUMER_KEY?.trim()
  const secret = process.env.MPESA_CONSUMER_SECRET?.trim()
  const shortcode = process.env.MPESA_SHORTCODE?.trim()
  const passkey = process.env.MPESA_PASSKEY?.trim()

  if (!key || !secret || !passkey || !shortcode) {
    return "M-Pesa credentials/shortcode/passkey must be nonblank"
  }
  if (isProd && shortcode === "174379") {
    return "Sandbox shortcode 174379 cannot be used in production"
  }
  return null
}

export function assertMpesaRuntimeConfig():
  | { ok: true }
  | { ok: false; reason: string } {
  const appEnv = resolveServerEnvironment(
    process.env.VERCEL_ENV,
    process.env.NODE_ENV,
  )
  const isProd =
    appEnv === "production" || process.env.DARAJA_ENV === "production"
  const credError = validateMpesaCredentials(isProd)
  if (credError) return { ok: false, reason: credError }

  const apiUrlError = validateMpesaApiUrl(isProd)
  if (apiUrlError) return { ok: false, reason: apiUrlError }

  const callbackUrlError = validateMpesaCallbackUrl()
  if (callbackUrlError) return { ok: false, reason: callbackUrlError }

  if (
    appEnv === "production" &&
    process.env.DARAJA_ENV !== "production" &&
    !process.env.MPESA_CALLBACK_SECRET?.trim()
  ) {
    return {
      ok: false,
      reason:
        "Production callbacks require DARAJA_ENV=production or MPESA_CALLBACK_SECRET",
    }
  }

  return { ok: true }
}

function markAttemptDispatchInProgressEffect(
  deps: Pick<
    PaymentServiceDeps,
    "initPaymentAttempt" | "markAttemptDispatchInProgress"
  >,
  orderId: string,
  attemptId: string,
): Effect.Effect<void, NotFoundError | SupabaseQueryError> {
  const customMark = deps.markAttemptDispatchInProgress
  if (!customMark && deps.initPaymentAttempt) {
    return Effect.void
  }
  const runWrite = customMark
    ? Effect.tryPromise({
        try: () => customMark(attemptId),
        catch: err =>
          new SupabaseQueryError({
            table: "payment_attempts",
            code: "DISPATCH_LOCK_FAILED",
            message: err instanceof Error ? err.message : String(err),
          }),
      }).pipe(
        Effect.flatMap(({ error }) =>
          error
            ? Effect.fail(
                new SupabaseQueryError({
                  table: "payment_attempts",
                  code: error.code,
                  message: error.message,
                }),
              )
            : Effect.void,
        ),
      )
    : queryEffect(
        "payment_attempts",
        createAdminClient()
          .from("payment_attempts")
          .update({
            raw_payload: {
              reconciliation_required: true,
              dispatch_in_progress: true,
            },
          })
          .eq("id", attemptId)
          .eq("status", "initiated"),
      ).pipe(Effect.asVoid)

  return runWrite.pipe(
    Effect.tapError(err =>
      Effect.sync(() => {
        console.error(
          "[RECONCILIATION] Failed to persist pre-STK dispatch lock",
          { orderId, attemptId, error: err },
        )
      }),
    ),
  )
}

function persistReconciliationLockEffect(
  deps: Pick<PaymentServiceDeps, "markAttemptReconciliationRequired">,
  orderId: string,
  attemptId: string,
  checkoutRequestId: string,
) {
  const customMark = deps.markAttemptReconciliationRequired
  if (customMark) {
    return Effect.tryPromise({
      try: () => customMark(attemptId, checkoutRequestId),
      catch: markErr =>
        markErr instanceof Error ? markErr.message : String(markErr),
    }).pipe(
      Effect.tapError(markErr =>
        Effect.sync(() => {
          console.warn(
            "[RECONCILIATION] Failed to persist reconciliation lock",
            { orderId, attemptId, error: markErr },
          )
        }),
      ),
      Effect.orElseSucceed(() => undefined),
    )
  }
  return queryEffect(
    "payment_attempts",
    createAdminClient()
      .from("payment_attempts")
      .update({
        raw_payload: {
          reconciliation_required: true,
          checkout_request_id: checkoutRequestId,
        },
      })
      .eq("id", attemptId)
      .eq("status", "initiated"),
  ).pipe(
    Effect.asVoid,
    Effect.tapError(markErr =>
      Effect.sync(() => {
        console.warn("[RECONCILIATION] Failed to persist reconciliation lock", {
          orderId,
          attemptId,
          error: markErr,
        })
      }),
    ),
    Effect.orElseSucceed(() => undefined),
  )
}

export function initiateMpesaStkEffect(
  phone: string,
  orderId: string,
  deps: PaymentServiceDeps = {},
): Effect.Effect<
  {
    MerchantRequestID: string
    CheckoutRequestID: string
    ResponseCode: string
    ResponseDescription: string
    CustomerMessage: string
    _warning?: string
  },
  | BadRequestError
  | ConflictError
  | ForbiddenError
  | GatewayError
  | NotFoundError
  | RateLimitError
  | ServiceUnavailableError
  | SupabaseQueryError
  | UnauthorizedError
> {
  if (!(deps.mpesaEnabled ?? MPESA_ENABLED)) {
    return Effect.fail(
      new ServiceUnavailableError({
        message:
          "M-Pesa payments are temporarily unavailable. Please use PayPal.",
      }),
    )
  }

  return Effect.gen(function* () {
    const caller = yield* resolveAuthorizedCallerEffect(
      {
        prefix: "mpesa-stkpush",
        requests: 3,
        window: "1 m",
        fallback: mpesaRateLimiter,
        ...(deps.rateLimiter ? { custom: deps.rateLimiter } : {}),
      },
      deps.resolveOrderCaller ?? resolveOrderCaller,
    )
    const adminClient = yield* getAdminClientEffect()
    const sendStkPush = deps.initiateSTKPush ?? initiateSTKPush

    const row = yield* queryEffect(
      "orders",
      deps.fetchOrderRow
        ? deps.fetchOrderRow(orderId)
        : adminClient.from("orders").select("*").eq("id", orderId).single(),
    ).pipe(
      Effect.catchTag("SupabaseQueryError", () =>
        Effect.fail(
          new NotFoundError({ resource: "Order", identifier: orderId }),
        ),
      ),
    )

    const parsed = publicOrdersRowSchema.safeParse(row)
    if (!parsed.success) {
      return yield* Effect.fail(
        new NotFoundError({ resource: "Order", identifier: orderId }),
      )
    }

    const { status, amount_due_now } = parsed.data
    if (!ownsOrder(parsed.data, caller)) {
      return yield* Effect.fail(new ForbiddenError({ message: "Forbidden" }))
    }
    if (status !== "payment_due") {
      return yield* Effect.fail(
        new ConflictError({ message: "Order is not awaiting payment" }),
      )
    }
    if (!amount_due_now || amount_due_now <= 0) {
      return yield* Effect.fail(
        new BadRequestError({ message: "Order has no deposit amount due" }),
      )
    }

    if (!deps.initiateSTKPush || deps.validateMpesaConfig) {
      const configCheck = assertMpesaRuntimeConfig()
      if (!configCheck.ok) {
        console.error("[CONFIG] M-Pesa runtime configuration invalid", {
          reason: configCheck.reason,
          orderId,
        })
        return yield* Effect.fail(
          new ServiceUnavailableError({
            message:
              "M-Pesa payments are temporarily unavailable. Please use PayPal.",
          }),
        )
      }
    }

    const attemptId = yield* initAttemptEffect(deps, {
      p_order_id: orderId,
      p_method: "mpesa",
      p_amount: amount_due_now,
      p_currency: parsed.data.currency,
    })

    yield* markAttemptDispatchInProgressEffect(deps, orderId, attemptId).pipe(
      Effect.tapError(() => failAttemptSilently(deps, attemptId)),
    )

    const result = yield* Effect.tryPromise({
      try: () => sendStkPush({ phone, amount: amount_due_now, orderId }),
      catch: err =>
        new GatewayError({
          gateway: "mpesa",
          message: err instanceof Error ? err.message : "STK Push failed",
        }),
    }).pipe(Effect.tapError(() => failAttemptSilently(deps, attemptId)))

    if (!result.CheckoutRequestID) {
      yield* failAttemptSilently(deps, attemptId)
      console.error("STK Push response missing CheckoutRequestID", {
        orderId,
        responseCode: result.ResponseCode,
      })
      return yield* Effect.fail(
        new GatewayError({
          gateway: "mpesa",
          message: "STK Push response incomplete",
        }),
      )
    }

    const { error: persistError } = yield* completeAttemptEffect(
      deps,
      attemptId,
      result.CheckoutRequestID,
    )

    if (persistError) {
      yield* persistReconciliationLockEffect(
        deps,
        orderId,
        attemptId,
        result.CheckoutRequestID,
      )
      console.error(
        "[RECONCILIATION] M-Pesa attempt persistence failed after STK dispatch",
        {
          orderId,
          attemptId,
          checkoutRequestId: result.CheckoutRequestID,
          error: persistError,
        },
      )
      return yield* Effect.fail(
        new SupabaseQueryError({
          table: "payment_attempts",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
          message:
            "Payment prompt sent, but saving the transaction reference failed. Do not retry payment; check status or contact support.",
          context: {
            attemptId,
            checkoutRequestId: result.CheckoutRequestID,
            underlyingError: persistError,
          },
        }),
      )
    }

    return result
  })
}

async function findOrderByCheckoutRequestId(
  checkoutRequestId: string,
  deps: Pick<PaymentServiceDeps, "getOrderByPaymentRef"> = {},
) {
  const fetchByPaymentRef = deps.getOrderByPaymentRef ?? getOrderByPaymentRef
  return fetchByPaymentRef(checkoutRequestId)
}

function deriveMpesaSettlementState(
  currentOrder: {
    status: Database["public"]["Enums"]["order_status"]
    attempt_status?: Database["public"]["Enums"]["payment_attempt_status"]
    settled_gateway_tx_id: string | null
    settled_receipt_number?: string | null
    attempt_refund_required_at?: string | null
  },
  checkoutRequestId: string,
): {
  settlementStatus: "pending" | "settled" | "refund_required" | "failed"
  receiptNumber: string | null
} {
  const isOrderSettled =
    currentOrder.status === "processing" || currentOrder.status === "fulfilled"
  const isSettledForAttempt =
    isOrderSettled && currentOrder.settled_gateway_tx_id === checkoutRequestId
  const isRefundRequired =
    currentOrder.status === "paid_refund_required" ||
    currentOrder.attempt_refund_required_at != null
  const isTerminalNonSettled =
    currentOrder.status === "cancelled" ||
    currentOrder.status === "refunded" ||
    currentOrder.attempt_status === "failed" ||
    (isOrderSettled && currentOrder.settled_gateway_tx_id !== checkoutRequestId)

  if (isSettledForAttempt) {
    return {
      settlementStatus: "settled",
      receiptNumber: currentOrder.settled_receipt_number ?? null,
    }
  }
  if (isRefundRequired) {
    return { settlementStatus: "refund_required", receiptNumber: null }
  }
  if (isTerminalNonSettled) {
    return { settlementStatus: "failed", receiptNumber: null }
  }
  return { settlementStatus: "pending", receiptNumber: null }
}

export function getMpesaStatusEffect(
  checkoutRequestId: string,
  deps: PaymentServiceDeps = {},
): Effect.Effect<
  {
    ResultCode: string
    ResultDesc: string
    MpesaReceiptNumber: string | null
    order_status: Database["public"]["Enums"]["order_status"]
    settlement_status: "pending" | "settled" | "refund_required" | "failed"
  },
  GatewayError | NotFoundError | SupabaseQueryError
> {
  return Effect.gen(function* () {
    const resolveCaller = deps.resolveOrderCaller ?? resolveOrderCaller
    const queryStatus = deps.querySTKStatus ?? querySTKStatus
    const [caller, order] = yield* Effect.tryPromise({
      try: () =>
        Promise.all([
          resolveCaller(),
          findOrderByCheckoutRequestId(checkoutRequestId, deps),
        ]),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })

    if (!order || !ownsOrder(order, caller)) {
      return yield* Effect.fail(
        new NotFoundError({ resource: "Order", identifier: checkoutRequestId }),
      )
    }

    const result = yield* Effect.tryPromise({
      try: () => queryStatus(checkoutRequestId),
      catch: err =>
        new GatewayError({
          gateway: "mpesa",
          message:
            err instanceof Error
              ? err.message
              : "Failed to check payment status",
        }),
    })

    const latestOrder = yield* Effect.tryPromise({
      try: () => findOrderByCheckoutRequestId(checkoutRequestId, deps),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })
    const currentOrder = latestOrder ?? order

    const { settlementStatus, receiptNumber } = deriveMpesaSettlementState(
      currentOrder,
      checkoutRequestId,
    )

    return {
      ResultCode: result.ResultCode,
      ResultDesc: result.ResultDesc,
      MpesaReceiptNumber: receiptNumber,
      order_status: currentOrder.status,
      settlement_status: settlementStatus,
    }
  })
}

export function getCallbackClientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim()
  if (realIp) return realIp
  const vercelIp = headers.get("x-vercel-forwarded-for")?.trim()
  if (vercelIp) return vercelIp
  const forwarded = headers.get("x-forwarded-for")
  if (!forwarded) return ""
  const parts = forwarded.split(",")
  return parts[0]?.trim() ?? ""
}

const MPESA_LOOKUP_BACKOFF_MS = [250, 500, 1000]

export async function lookupMpesaOrderForCallback(
  checkoutRequestId: string,
  _isSuccess: boolean,
  fetchByRef: typeof getOrderByPaymentRef = getOrderByPaymentRef,
  sleep: (ms: number) => Promise<void> = ms =>
    new Promise(resolve => setTimeout(resolve, ms)),
) {
  const first = await fetchByRef(checkoutRequestId)
  if (first) return first
  for (const delayMs of MPESA_LOOKUP_BACKOFF_MS) {
    await sleep(delayMs)
    const retry = await fetchByRef(checkoutRequestId)
    if (retry) return retry
  }
  return null
}

function settlePaymentAttemptEffect(
  adminClient: ReturnType<typeof createAdminClient>,
  settleInput: SettlePaymentAttemptInput,
) {
  return validatedRpcEffect(
    () =>
      unwrapRpc(
        adminClient.rpc("settle_payment_attempt", {
          p_gateway_tx_id: settleInput.gatewayTxId,
          p_method: settleInput.method,
          ...(settleInput.receiptNumber != null
            ? { p_receipt_number: settleInput.receiptNumber }
            : {}),
          p_raw_payload: settleInput.rawPayload,
          p_order_id: settleInput.orderId,
          p_verified_order_binding: settleInput.verifiedOrderBinding ?? false,
          ...(settleInput.collectedAmount != null
            ? { p_collected_amount: settleInput.collectedAmount }
            : {}),
          p_force_quarantine: settleInput.forceQuarantine ?? false,
        }),
      ),
    "settle_payment_attempt",
    publicSettlePaymentAttemptReturnsSchema,
    "settle_payment_attempt",
  )
}

async function runSettlePaymentAttemptRpc(
  adminClient: ReturnType<typeof createAdminClient>,
  settleInput: SettlePaymentAttemptInput,
): Promise<{ code: string; message: string } | null> {
  return Effect.runPromise(
    settlePaymentAttemptEffect(adminClient, settleInput).pipe(
      Effect.as(null as { code: string; message: string } | null),
      Effect.catchTags({
        SupabaseRPCError: e =>
          Effect.succeed({ code: e.code, message: e.message }),
        ValidationError: e =>
          Effect.succeed({ code: "VALIDATION_ERROR", message: e.message }),
      }),
    ),
  )
}

async function settleMpesaCallbackOrder(
  settleInput: SettlePaymentAttemptInput,
  customSettle: PaymentServiceDeps["settlePaymentAttempt"],
) {
  if (customSettle) {
    return customSettle(settleInput)
  }
  return runSettlePaymentAttemptRpc(createAdminClient(), settleInput)
}

async function persistUnmatchedMpesaCallback(
  input: {
    checkoutRequestId: string
    receiptNumber: string | null
    amount: number | undefined
    rawPayload: Json
  },
  customRecorder: PaymentServiceDeps["recordUnmatchedCallback"],
) {
  if (customRecorder) {
    await customRecorder(input)
    return
  }
  await Effect.runPromise(
    rpcEffect(
      () =>
        unwrapRpc(
          createAdminClient().rpc("record_unmatched_mpesa_callback", {
            p_checkout_request_id: input.checkoutRequestId,
            ...(input.receiptNumber != null
              ? { p_receipt_number: input.receiptNumber }
              : {}),
            ...(input.amount != null ? { p_amount: input.amount } : {}),
            p_raw_payload: input.rawPayload,
          }),
        ),
      "record_unmatched_mpesa_callback",
    ),
  )
}

function isValidMpesaAmount(
  orderId: string,
  amountDueNow: number,
  receivedAmount: number | undefined,
): boolean {
  const expectedAmount = Math.ceil(amountDueNow)
  if (
    receivedAmount != null &&
    Number.isFinite(receivedAmount) &&
    receivedAmount === expectedAmount
  ) {
    return true
  }
  console.error("[SECURITY] M-Pesa callback amount mismatch", {
    orderId,
    expectedAmount,
    receivedAmount,
  })
  return false
}

function isAuthorizedMpesaCallback(headers: Headers): boolean {
  const clientIp = getCallbackClientIp(headers)
  if (process.env.DARAJA_ENV === "production") {
    const isAllowed = SAFARICOM_IP_RANGES.some(prefix =>
      clientIp.startsWith(prefix),
    )
    if (!isAllowed) {
      console.warn(`M-Pesa callback: rejected IP ${clientIp}`)
      return false
    }
  }

  const expectedSecret = process.env.MPESA_CALLBACK_SECRET
  if (expectedSecret && headers.get("x-callback-secret") !== expectedSecret) {
    console.warn("M-Pesa callback: invalid or missing secret")
    return false
  }
  const appEnv = resolveServerEnvironment(
    process.env.VERCEL_ENV,
    process.env.NODE_ENV,
  )
  if (
    appEnv === "production" &&
    process.env.DARAJA_ENV !== "production" &&
    !expectedSecret
  ) {
    console.error(
      "[SECURITY] M-Pesa callback rejected: no callback verification configured in production",
    )
    return false
  }
  return true
}

const FAIL_ATTEMPT_BACKOFF_MS = [150, 300]

async function failMpesaAttemptForCallback(
  orderId: string,
  checkoutRequestId: string,
  deps: Pick<PaymentServiceDeps, "findOpenMpesaAttempt" | "failPaymentAttempt">,
  sleep: (ms: number) => Promise<void>,
) {
  const attemptId = deps.findOpenMpesaAttempt
    ? await deps.findOpenMpesaAttempt(orderId, checkoutRequestId)
    : await Effect.runPromise(
        queryEffect(
          "payment_attempts",
          createAdminClient()
            .from("payment_attempts")
            .select("id")
            .eq("order_id", orderId)
            .eq("gateway_tx_id", checkoutRequestId)
            .in("status", ["initiated", "pending_gateway"])
            .limit(1),
        ).pipe(
          Effect.map(rows => rows[0]?.id ?? null),
          Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
        ),
      )

  if (!attemptId) return

  const failAttempt =
    deps.failPaymentAttempt ??
    ((id: string) =>
      Effect.runPromise(
        rpcEffect(
          () =>
            unwrapRpc(
              createAdminClient().rpc("fail_payment_attempt", {
                p_attempt_id: id,
              }),
            ),
          "fail_payment_attempt",
        ).pipe(
          Effect.as({ error: null }),
          Effect.catchTag("SupabaseRPCError", e =>
            Effect.succeed({ error: { code: e.code, message: e.message } }),
          ),
        ),
      ))

  let lastError: { code: string; message: string } | null = null
  for (let i = 0; i <= FAIL_ATTEMPT_BACKOFF_MS.length; i++) {
    const res = await failAttempt(attemptId)
    if (!res.error) return
    lastError = res.error
    const delayMs = FAIL_ATTEMPT_BACKOFF_MS[i]
    if (delayMs !== undefined) {
      await sleep(delayMs)
    }
  }

  console.error("Failed to mark M-Pesa payment attempt failed on callback", {
    orderId,
    attemptId,
    checkoutRequestId,
    error: lastError,
  })
  throw new Error(lastError?.message ?? "Failed to mark M-Pesa attempt failed")
}

export async function handleMpesaCallback(
  headers: Headers,
  body: STKCallback,
  deps: Pick<
    PaymentServiceDeps,
    | "getOrderByPaymentRef"
    | "settlePaymentAttempt"
    | "recordUnmatchedCallback"
    | "findOpenMpesaAttempt"
    | "failPaymentAttempt"
  > & {
    sleep?: (ms: number) => Promise<void>
  } = {},
): Promise<{ ResultCode: number; ResultDesc: string }> {
  if (!isAuthorizedMpesaCallback(headers)) {
    return { ResultCode: 0, ResultDesc: "Accepted" }
  }

  try {
    const result = parseCallback(body)
    const rawPayload = {
      checkout_request_id: result.checkoutRequestId,
      ...body,
    } as Json
    const receiptNumber = result.mpesaReceiptNumber ?? null
    const sleep =
      deps.sleep ??
      ((ms: number) => new Promise(resolve => setTimeout(resolve, ms)))

    const order = await lookupMpesaOrderForCallback(
      result.checkoutRequestId,
      result.success,
      deps.getOrderByPaymentRef ?? getOrderByPaymentRef,
      deps.sleep,
    )
    if (!order) {
      console.warn(
        result.success
          ? "[SECURITY][MPESA] Successful callback arrived before CheckoutRequestID was recorded; persisting for reconciliation"
          : "[SECURITY][MPESA] Failed callback arrived before CheckoutRequestID was recorded; persisting for reconciliation",
        result.checkoutRequestId,
      )
      try {
        await persistUnmatchedMpesaCallback(
          {
            checkoutRequestId: result.checkoutRequestId,
            receiptNumber,
            amount: result.amount,
            rawPayload,
          },
          deps.recordUnmatchedCallback,
        )
      } catch (persistErr) {
        console.error(
          "[SECURITY][MPESA] Failed to persist unmatched callback",
          {
            error: persistErr,
            checkoutRequestId: result.checkoutRequestId,
            receiptNumber,
          },
        )
        throw persistErr
      }
      return { ResultCode: 0, ResultDesc: "Accepted" }
    }

    if (!result.success && TERMINAL_STATES.has(order.status)) {
      return { ResultCode: 0, ResultDesc: "Accepted" }
    }

    if (result.success) {
      const amountValid = isValidMpesaAmount(
        order.id,
        order.amount_due_now,
        result.amount,
      )
      const updateError = await settleMpesaCallbackOrder(
        {
          gatewayTxId: result.checkoutRequestId,
          method: "mpesa",
          receiptNumber,
          rawPayload,
          orderId: order.id,
          collectedAmount: result.amount,
          forceQuarantine: !amountValid,
        },
        deps.settlePaymentAttempt,
      )

      if (updateError) {
        console.error("M-Pesa payment state persistence failed", {
          error: { code: updateError.code, message: updateError.message },
          context: { function: "handleMpesaCallback", orderId: order.id },
        })
        throw new Error(updateError.message)
      }
    } else {
      console.warn("M-Pesa payment failed:", result.resultDesc)
      await failMpesaAttemptForCallback(
        order.id,
        result.checkoutRequestId,
        deps,
        sleep,
      )
    }

    return { ResultCode: 0, ResultDesc: "Accepted" }
  } catch (error) {
    console.error("Callback error:", error)
    throw error
  }
}

async function fetchPayPalOrderReference(
  paypalOrderId: string,
): Promise<string | undefined> {
  try {
    const token = await getPayPalAccessToken()
    const res = await fetch(
      `${PAYPAL_API_URL}/v2/checkout/orders/${paypalOrderId}`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
    if (!res.ok) return undefined
    const orderData = (await res.json()) as {
      purchase_units?: { reference_id?: string }[]
    }
    return orderData.purchase_units?.[0]?.reference_id
  } catch (err) {
    console.error("Failed to query PayPal order details:", err)
    return undefined
  }
}

async function resolvePaypalWebhookRefs(
  payload: z.infer<typeof paypalWebhookSchema>,
  fetchReference: (
    paypalOrderId: string,
  ) => Promise<string | undefined> = fetchPayPalOrderReference,
): Promise<{
  paypalOrderId: string | undefined
  orderId: string | undefined
}> {
  const { resource } = payload
  const paypalOrderId = resource.supplementary_data?.related_ids?.order_id
  const directOrderId =
    resource.custom_id ?? resource.purchase_units?.[0]?.reference_id
  const orderId =
    directOrderId ??
    (paypalOrderId ? await fetchReference(paypalOrderId) : undefined)

  return { paypalOrderId, orderId }
}

function verifyWebhookSignatureEffect(
  headers: Headers,
  webhookEvent: unknown,
  verifySig: typeof verifyPayPalWebhookSignature,
): Effect.Effect<void, GatewayError | UnauthorizedError> {
  return Effect.tryPromise({
    try: () => verifySig(headers, webhookEvent),
    catch: err =>
      new GatewayError({
        gateway: "paypal",
        message:
          err instanceof Error
            ? err.message
            : "Failed to verify PayPal webhook signature",
      }),
  }).pipe(
    Effect.flatMap(verified =>
      verified
        ? Effect.void
        : Effect.fail(
            new UnauthorizedError({
              message: "Invalid PayPal webhook signature",
            }),
          ),
    ),
  )
}

const paypalAttemptBindingSchema = publicPaymentAttemptsRowSchema
  .pick({
    id: true,
    gateway_tx_id: true,
  })
  .array()

const webhookOrderSchema = publicOrdersRowSchema.pick({
  id: true,
  gateway_amount: true,
  gateway_currency: true,
})

function isValidPaypalWebhookAmount(
  order: Pick<PublicOrdersRow, "id" | "gateway_amount" | "gateway_currency">,
  amount:
    | { currency_code?: string | undefined; value?: string | undefined }
    | undefined,
): boolean {
  const receivedValue = amount?.value != null ? Number(amount.value) : NaN
  const receivedCurrency = amount?.currency_code?.toUpperCase()
  const expectedAmount = order.gateway_amount
  const expectedCurrency = (order.gateway_currency ?? "USD").toUpperCase()

  if (
    expectedAmount == null ||
    !Number.isFinite(receivedValue) ||
    Math.abs(receivedValue - expectedAmount) > AMOUNT_TOLERANCE_USD ||
    !receivedCurrency ||
    receivedCurrency !== expectedCurrency
  ) {
    console.error("[SECURITY] PayPal webhook amount/currency mismatch", {
      orderId: order.id,
      expectedAmount,
      expectedCurrency,
      receivedValue: amount?.value,
      receivedCurrency: amount?.currency_code,
    })
    return false
  }
  return true
}

function resolveWebhookOrderEffect(
  orderId: string | undefined,
  gatewayTxId: string | undefined,
  deps: Pick<PaymentServiceDeps, "getOrderById" | "getOrderByPaymentRef">,
) {
  const fetchByPaymentRef = deps.getOrderByPaymentRef ?? getOrderByPaymentRef
  const validOrderId = orderId
    ? publicOrdersRowSchema.shape.id.safeParse(orderId)
    : null

  return Effect.gen(function* () {
    if (validOrderId?.success) {
      const customGetOrderById = deps.getOrderById
      const byId = customGetOrderById
        ? yield* Effect.tryPromise({
            try: () => customGetOrderById(validOrderId.data),
            catch: err =>
              new SupabaseQueryError({
                table: "orders",
                code: "UNKNOWN",
                message: String(err),
              }),
          })
        : yield* queryEffect(
            "orders",
            createAdminClient()
              .from("orders")
              .select("id, gateway_amount, gateway_currency")
              .eq("id", validOrderId.data)
              .maybeSingle(),
          ).pipe(
            Effect.flatMap(row => {
              const parsed = webhookOrderSchema.safeParse(row)
              if (!parsed.success) {
                return Effect.logError(
                  "Webhook order payload validation failed",
                ).pipe(
                  Effect.annotateLogs({
                    orderId: validOrderId.data,
                    issues: parsed.error.issues.map(i => i.message).join("; "),
                  }),
                  Effect.flatMap(() =>
                    Effect.fail(
                      new ValidationError({
                        schema: "webhook_order",
                        message:
                          parsed.error.issues[0]?.message ??
                          "Invalid order row",
                        input: row,
                      }),
                    ),
                  ),
                )
              }
              return Effect.succeed(parsed.data)
            }),
            Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
          )
      if (byId) return byId
    }
    if (!gatewayTxId) return null
    return yield* Effect.tryPromise({
      try: () => fetchByPaymentRef(gatewayTxId),
      catch: err =>
        new SupabaseQueryError({
          table: "payment_attempts",
          code: "UNKNOWN",
          message: String(err),
        }),
    })
  })
}

function settleWebhookOrderEffect(
  settleInput: SettlePaymentAttemptInput,
  customSettle: PaymentServiceDeps["settlePaymentAttempt"],
) {
  if (customSettle) {
    return Effect.tryPromise({
      try: () => customSettle(settleInput),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })
  }

  return getAdminClientEffect().pipe(
    Effect.flatMap(adminClient =>
      Effect.tryPromise({
        try: () => runSettlePaymentAttemptRpc(adminClient, settleInput),
        catch: err =>
          new SupabaseQueryError({
            table: "orders",
            code: "UNKNOWN",
            message: String(err),
          }),
      }),
    ),
  )
}

export function handlePaypalWebhookEffect(
  headers: Headers,
  payload: z.infer<typeof paypalWebhookSchema>,
  rawPayload: unknown,
  deps: PaymentServiceDeps = {},
): Effect.Effect<
  { received: true },
  | BadRequestError
  | GatewayError
  | SupabaseQueryError
  | UnauthorizedError
  | ValidationError
> {
  return Effect.gen(function* () {
    yield* verifyWebhookSignatureEffect(
      headers,
      rawPayload ?? payload,
      deps.verifyWebhookSignature ?? verifyPayPalWebhookSignature,
    )

    if (payload.event_type !== "PAYMENT.CAPTURE.COMPLETED")
      return { received: true as const }
    const { paypalOrderId, orderId } = yield* Effect.tryPromise({
      try: () =>
        resolvePaypalWebhookRefs(
          payload,
          deps.fetchPayPalOrderReference ?? fetchPayPalOrderReference,
        ),
      catch: err =>
        new GatewayError({
          gateway: "paypal",
          message:
            err instanceof Error
              ? err.message
              : "Webhook reference lookup failed",
        }),
    })

    const gatewayTxId = paypalOrderId
    const existing = yield* resolveWebhookOrderEffect(
      orderId,
      gatewayTxId,
      deps,
    )
    if (!existing || !gatewayTxId || !payload.resource.id) {
      return yield* Effect.fail(
        new GatewayError({
          gateway: "paypal",
          message: "Completed capture references unresolved",
        }),
      )
    }

    const amountValid = isValidPaypalWebhookAmount(
      existing,
      payload.resource.amount,
    )

    const rawCollected =
      payload.resource.amount?.value != null
        ? Number(payload.resource.amount.value)
        : undefined
    const collectedAmount =
      rawCollected !== undefined && Number.isFinite(rawCollected)
        ? rawCollected
        : undefined

    const updateError = yield* settleWebhookOrderEffect(
      {
        gatewayTxId,
        method: "paypal",
        receiptNumber: payload.resource.id,
        rawPayload: (rawPayload ?? payload) as Json,
        orderId: existing.id,
        ...(collectedAmount !== undefined ? { collectedAmount } : {}),
        verifiedOrderBinding: Boolean(orderId && paypalOrderId),
        forceQuarantine: !amountValid,
      },
      deps.settlePaymentAttempt,
    )

    if (updateError) {
      return yield* Effect.fail(
        new SupabaseQueryError({
          table: "orders",
          code: updateError.code,
          message: updateError.message,
        }),
      )
    }

    return { received: true as const }
  })
}
