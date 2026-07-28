import { getOrderById, getOrderByPaymentRef } from "@/lib/data/orders"
import { sendOrderPaymentConfirmation } from "@lib/email/payment-confirmation"
import {
  ownsOrder,
  resolveOrderCaller,
  type OrderCaller,
} from "@/lib/helpers/orderOwnership.server"
import { capturePayPalPayment } from "@lib/payments/paypal"
import { createAdminClient } from "@lib/supabase/admin"
import type { Json } from "@app-types/supabase"
import { paypalCaptureRequestSchema } from "@schemas/payment"
import type { PublicOrdersRow } from "@schemas/supazod"
import { after, NextResponse } from "next/server"
import { Effect } from "@/lib/effect"

const AMOUNT_TOLERANCE_USD = 0.5

type OrderCaptureInfo = Pick<
  PublicOrdersRow,
  | "id"
  | "user_id"
  | "sid"
  | "contact_email"
  | "amount_due_now"
  | "gateway_amount"
  | "gateway_transaction_id"
  | "status"
>

type CaptureOutcome =
  | { ok: true; captureId: string | undefined; status: string }
  | { ok: false; error: string }

export function checkCaptureBinding(
  order: Pick<PublicOrdersRow, "id" | "gateway_transaction_id">,
  result: { purchase_units?: { reference_id?: string }[] },
  gatewayTxId: string,
): CaptureOutcome | null {
  const referenceId = result.purchase_units?.[0]?.reference_id
  if (referenceId && referenceId !== order.id) {
    console.error("[SECURITY] PayPal capture reference ID mismatch", {
      orderId: order.id,
      paypalReferenceId: referenceId,
    })
    return { ok: false, error: "reference_mismatch" }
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
    payments?: { captures?: { id?: string; amount?: { value?: string } }[] }
  }[]
}) {
  const units = result.purchase_units
  if (!units || units.length === 0)
    return { captureId: undefined, captureValue: "0" }
  const payments = units[0]?.payments
  if (!payments || !payments.captures || payments.captures.length === 0) {
    return { captureId: undefined, captureValue: "0" }
  }
  const firstCapture = payments.captures[0]
  return {
    captureId: firstCapture?.id,
    captureValue: firstCapture?.amount?.value ?? "0",
  }
}

function checkCaptureAmount(
  expectedUsd: number,
  captureValue: string,
  orderId: string,
): CaptureOutcome | null {
  const capturedUsd = parseFloat(captureValue)
  if (Math.abs(capturedUsd - expectedUsd) > AMOUNT_TOLERANCE_USD) {
    console.error("[SECURITY] PayPal capture amount mismatch", {
      orderId,
      expected: expectedUsd,
      captured: capturedUsd,
    })
    return { ok: false, error: "amount_mismatch" }
  }
  return null
}

async function processCapture(
  order: OrderCaptureInfo,
  result: {
    purchase_units?: {
      reference_id?: string
      payments?: { captures?: { id?: string; amount?: { value?: string } }[] }
    }[]
    status: string
  },
  gatewayTxId: string,
): Promise<CaptureOutcome> {
  const bindingCheck = checkCaptureBinding(order, result, gatewayTxId)
  if (bindingCheck) return bindingCheck

  if (result.status !== "COMPLETED") {
    return { ok: false, error: "payment_not_completed" }
  }

  const preCaptureCheck = checkPreCaptureState(order)
  if (preCaptureCheck) return preCaptureCheck

  const { captureId, captureValue } = extractCaptureDetails(result)
  const expectedUsd = order.gateway_amount ?? 0
  const amountCheck = checkCaptureAmount(expectedUsd, captureValue, order.id)
  if (amountCheck) return amountCheck

  const supabase = createAdminClient()

  // Keep the PayPal *order* id in gateway_transaction_id — it is the binding
  // key that checkCaptureBinding matches on a duplicate redirect/retry (so an
  // already-paid order confirms idempotently instead of failing
  // transaction_mismatch) and the ref the getOrderByPaymentRef redirect
  // fallback looks up. The capture id is preserved inside payment_metadata
  // (result.purchase_units[].payments.captures[].id) and is still returned to
  // the caller / used as the receipt number.
  const { error: updateError } = await supabase
    .from("orders")
    .update({
      payment_metadata: result as Json,
      payment_method: "paypal",
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id)

  if (updateError) {
    console.error("PayPal capture state persistence failed", {
      error: { code: updateError.code, message: updateError.message },
      context: { function: "processCapture", orderId: order.id },
    })
    return { ok: false, error: "capture_persistence_failed" }
  }

  // after(): the receipt send survives past the response instead of being
  // killed on serverless teardown (previously fire-and-forget, so it never
  // arrived automatically).
  after(() =>
    sendOrderPaymentConfirmation(order, {
      method: "paypal",
      receiptNumber: captureId ?? "N/A",
    }),
  )

  return { ok: true, captureId, status: result.status }
}

function checkPreCaptureState(order: OrderCaptureInfo): CaptureOutcome | null {
  if (order.status === "payment_due") return null
  if (order.status !== "processing") {
    console.error("[SECURITY] Capture attempt on non-capturable order", {
      orderId: order.id,
      status: order.status,
    })
  }
  return order.status === "processing"
    ? { ok: true, captureId: undefined, status: "COMPLETED" }
    : { ok: false, error: "order_not_capturable" }
}

async function handlePaypalRedirect(
  request: Request,
  token: string,
  orderId: string,
  caller: OrderCaller,
) {
  let order: OrderCaptureInfo | null = await getOrderById(orderId)
  if (!order || !ownsOrder(order, caller)) {
    // Cross-site GET redirect from PayPal can strip session cookies.
    // Fall back to verifying token binding via admin client.
    const refOrder = await getOrderByPaymentRef(token)
    if (refOrder?.id === orderId) {
      order = refOrder
    }
  }

  if (!order) {
    return NextResponse.redirect(
      new URL("/checkout?error=order_not_found", request.url),
    )
  }

  const result = await capturePayPalPayment(token)
  const outcome = await processCapture(order, result, token)

  if (!outcome.ok) {
    return NextResponse.redirect(
      new URL(`/checkout?error=${outcome.error}`, request.url),
    )
  }

  return NextResponse.redirect(
    new URL(`/checkout/confirmation?orderId=${orderId}`, request.url),
  )
}

async function handlePaypalApiPayload(request: Request, caller: OrderCaller) {
  const payload = paypalCaptureRequestSchema.safeParse(await request.json())

  if (!payload.success) {
    return NextResponse.json(
      { error: "paypal_order_id and order_id are required" },
      { status: 400 },
    )
  }

  const { paypal_order_id, order_id } = payload.data
  const order = await getOrderById(order_id)
  if (!order || !ownsOrder(order, caller)) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 })
  }

  const result = await capturePayPalPayment(paypal_order_id)
  const outcome = await processCapture(order, result, paypal_order_id)

  if (!outcome.ok) {
    console.error("[SECURITY] PayPal API capture failed", {
      orderId: order_id,
      error: outcome.error,
    })
    return NextResponse.json({ error: outcome.error }, { status: 400 })
  }

  return NextResponse.json({
    success: true,
    captureId: outcome.captureId,
    status: outcome.status,
  })
}

export async function GET(request: Request) {
  return Effect.runPromise(
    Effect.gen(function* () {
      const { searchParams } = new URL(request.url)
      const token = searchParams.get("token")
      const orderId = searchParams.get("order_id")

      if (!token || !orderId) {
        return NextResponse.redirect(
          new URL("/checkout?error=missing_params", request.url),
        )
      }
      const caller = yield* Effect.promise(() => resolveOrderCaller())
      return yield* Effect.promise(() =>
        handlePaypalRedirect(request, token, orderId, caller),
      )
    }).pipe(
      Effect.catchAllDefect(error => {
        console.error("PayPal GET redirect capture failed:", error)
        return Effect.succeed(
          NextResponse.redirect(
            new URL("/checkout?error=payment_failed", request.url),
          ),
        )
      }),
    ),
  )
}

export async function POST(request: Request) {
  return Effect.runPromise(
    Effect.gen(function* () {
      const { searchParams } = new URL(request.url)
      const token = searchParams.get("token")
      const orderIdFromQuery = searchParams.get("order_id")

      const caller = yield* Effect.promise(() => resolveOrderCaller())
      if (token && orderIdFromQuery) {
        return yield* Effect.promise(() =>
          handlePaypalRedirect(request, token, orderIdFromQuery, caller),
        )
      }

      return yield* Effect.promise(() =>
        handlePaypalApiPayload(request, caller),
      )
    }).pipe(
      Effect.catchAllDefect(error => {
        const errorName = error instanceof Error ? error.name : "UnknownError"
        console.error("PayPal capture error:", { errorType: errorName })
        if (
          request.url.includes("token=") &&
          request.url.includes("order_id=")
        ) {
          return Effect.succeed(
            NextResponse.redirect(
              new URL("/checkout?error=payment_failed", request.url),
            ),
          )
        }
        return Effect.succeed(
          NextResponse.json(
            { error: "Failed to capture PayPal payment" },
            { status: 500 },
          ),
        )
      }),
    ),
  )
}
