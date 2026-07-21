import { getOrderById } from "@/lib/data/orders"
import { sendPaymentConfirmation } from "@lib/email/send"
import { formatUserName } from "@lib/utils/user"
import { capturePayPalPayment } from "@lib/payments/paypal"
import { createAdminClient } from "@lib/supabase/admin"
import type { Json } from "@app-types/supabase"
import { NextResponse } from "next/server"
import { Effect } from "@/lib/effect"

const AMOUNT_TOLERANCE_USD = 0.5

type OrderCaptureInfo = {
  id: string
  user_id: string | null
  gateway_amount: number | null
  status: string
}

type CaptureOutcome =
  | { ok: true; captureId: string | undefined; status: string }
  | { ok: false; error: string }

async function processCapture(
  order: OrderCaptureInfo,
  result: {
    purchase_units?: {
      payments?: { captures?: { id?: string; amount?: { value?: string } }[] }
    }[]
    status: string
  },
  gatewayTxId: string,
): Promise<CaptureOutcome> {
  if (result.status !== "COMPLETED") {
    return { ok: false, error: "payment_not_completed" }
  }

  const capture = result.purchase_units?.[0]?.payments?.captures?.[0]
  const captureId = capture?.id
  const capturedAmount = capture?.amount

  const preCaptureCheck = checkPreCaptureState(order)
  if (preCaptureCheck) return preCaptureCheck

  const expectedUsd = order.gateway_amount ?? 0
  const captureValue = capturedAmount?.value ?? "0"
  const capturedUsd = parseFloat(captureValue)

  if (Math.abs(capturedUsd - expectedUsd) > AMOUNT_TOLERANCE_USD) {
    console.error("[SECURITY] PayPal capture amount mismatch", {
      orderId: order.id,
      expected: expectedUsd,
      captured: capturedUsd,
    })
    return { ok: false, error: "amount_mismatch" }
  }

  const supabase = createAdminClient()

  await supabase
    .from("orders")
    .update({
      gateway_transaction_id: captureId ?? gatewayTxId,
      payment_metadata: result as Json,
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id)

  void sendPaymentConfirmationEmail(
    supabase,
    order,
    order.id,
    captureValue,
    captureId ?? "N/A",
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

async function sendPaymentConfirmationEmail(
  supabase: ReturnType<typeof createAdminClient>,
  order: OrderCaptureInfo,
  orderId: string,
  amount: string,
  receiptNumber: string,
) {
  if (!order.user_id) return
  try {
    const { data: userData } = await supabase.auth.admin.getUserById(
      order.user_id,
    )
    if (userData.user?.email) {
      const meta = userData.user.user_metadata as Record<string, unknown>
      await sendPaymentConfirmation(userData.user.email, {
        userName: formatUserName(
          meta.first_name as string | undefined,
          meta.last_name as string | undefined,
          meta.full_name as string | undefined,
        ),
        orderId,
        amount: parseFloat(amount),
        paymentMethod: "paypal",
        receiptNumber,
      })
    }
  } catch (err) {
    console.error("Failed to send PayPal payment confirmation email:", err)
  }
}

async function handlePaypalRedirect(
  request: Request,
  token: string,
  orderId: string,
) {
  const order = await getOrderById(orderId)
  if (!order) {
    return NextResponse.redirect(
      new URL("/checkout?error=order_not_found", request.url),
    )
  }

  const result = await capturePayPalPayment(token)
  const outcome = await processCapture(order as OrderCaptureInfo, result, token)

  if (!outcome.ok) {
    return NextResponse.redirect(
      new URL(`/checkout?error=${outcome.error}`, request.url),
    )
  }

  return NextResponse.redirect(
    new URL(`/orders/${orderId}?status=success`, request.url),
  )
}

async function handlePaypalApiPayload(request: Request) {
  const { paypal_order_id, order_id } = (await request.json()) as {
    paypal_order_id: string
    order_id: string
  }

  if (!paypal_order_id || !order_id) {
    return NextResponse.json(
      { error: "paypal_order_id and order_id are required" },
      { status: 400 },
    )
  }

  const order = await getOrderById(order_id)
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 })
  }

  const result = await capturePayPalPayment(paypal_order_id)
  const outcome = await processCapture(
    order as OrderCaptureInfo,
    result,
    paypal_order_id,
  )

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
      return yield* Effect.promise(() =>
        handlePaypalRedirect(request, token, orderId),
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

      if (token && orderIdFromQuery) {
        return yield* Effect.promise(() =>
          handlePaypalRedirect(request, token, orderIdFromQuery),
        )
      }

      return yield* Effect.promise(() => handlePaypalApiPayload(request))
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
