import { OpenAPIHono, createRoute } from "@hono/zod-openapi"
import type { STKCallback } from "@lib/payments/mpesa"
import {
  apiErrorResponses,
  requiredCookieMutationOriginParameter,
} from "@schemas/api"
import {
  mpesaAckResponseSchema,
  mpesaStatusQuerySchema,
  mpesaStkRequestSchema,
  paypalCaptureRequestSchema,
  paypalCaptureResponseSchema,
  paypalCreateRequestSchema,
  paypalCreateResponseSchema,
  stkPushResponseSchema,
  stkStatusResponseSchema,
} from "@schemas/payment"
import { runEffectOrThrow, validationDefaultHook } from "../effectHttp"
import {
  capturePayPalApiEffect,
  capturePayPalRedirectUrl,
  createPayPalCheckoutEffect,
  getMpesaStatusEffect,
  handleMpesaCallback,
  initiateMpesaStkEffect,
} from "../services/payments"

const paypalCreateRoute = createRoute({
  method: "post",
  path: "/payments/paypal/create",
  security: [{ sessionCookie: [] }],
  parameters: [requiredCookieMutationOriginParameter],
  request: {
    body: {
      content: { "application/json": { schema: paypalCreateRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Created PayPal checkout order",
      content: { "application/json": { schema: paypalCreateResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const paypalCaptureRoute = createRoute({
  method: "post",
  path: "/payments/paypal/capture",
  security: [{ sessionCookie: [] }],
  parameters: [requiredCookieMutationOriginParameter],
  request: {
    body: {
      content: { "application/json": { schema: paypalCaptureRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Captured PayPal payment",
      content: { "application/json": { schema: paypalCaptureResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const mpesaStkPushRoute = createRoute({
  method: "post",
  path: "/payments/mpesa/stkpush",
  security: [{ sessionCookie: [] }],
  parameters: [requiredCookieMutationOriginParameter],
  request: {
    body: {
      content: { "application/json": { schema: mpesaStkRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Initiated M-Pesa STK push",
      content: { "application/json": { schema: stkPushResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const mpesaStatusRoute = createRoute({
  method: "get",
  path: "/payments/mpesa/status",
  description:
    "Provide the matching guest session cookie or the owning user's signed-in Supabase session cookie to identify the order owner.",
  security: [{ sessionCookie: [] }],
  request: {
    query: mpesaStatusQuerySchema,
  },
  responses: {
    200: {
      description: "Queried M-Pesa STK push status",
      content: { "application/json": { schema: stkStatusResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

function isValidCallbackItem(item: unknown): boolean {
  if (!item || typeof item !== "object") return false
  if (!("Name" in item) || typeof item.Name !== "string") return false
  if ("Value" in item && item.Value !== undefined && item.Value !== null) {
    return typeof item.Value === "string" || typeof item.Value === "number"
  }
  return true
}

function isValidCallbackMetadata(stk: object): boolean {
  if (!("CallbackMetadata" in stk)) return true
  const { CallbackMetadata: metadata } = stk
  if (metadata === undefined || metadata === null) return true
  if (typeof metadata !== "object") return false
  if (!("Item" in metadata) || metadata.Item === undefined) return true
  return (
    Array.isArray(metadata.Item) && metadata.Item.every(isValidCallbackItem)
  )
}

function isValidMpesaCallbackPayload(rawBody: unknown): rawBody is STKCallback {
  if (!rawBody || typeof rawBody !== "object" || !("Body" in rawBody)) {
    return false
  }
  const { Body: body } = rawBody
  if (!body || typeof body !== "object" || !("stkCallback" in body)) {
    return false
  }
  const { stkCallback: stk } = body
  if (
    !stk ||
    typeof stk !== "object" ||
    !("ResultCode" in stk) ||
    typeof stk.ResultCode !== "number" ||
    !Number.isInteger(stk.ResultCode)
  ) {
    return false
  }
  return (
    "CheckoutRequestID" in stk &&
    typeof stk.CheckoutRequestID === "string" &&
    stk.CheckoutRequestID.trim().length > 0 &&
    isValidCallbackMetadata(stk)
  )
}

export function createPaymentRoutes() {
  const router = new OpenAPIHono({
    defaultHook: validationDefaultHook,
  })

  // PayPal redirect return URLs (GET and POST with query params)
  router.get("/payments/paypal/capture", async c => {
    const token = c.req.query("token")
    const orderId = c.req.query("order_id")
    if (!token || !orderId) {
      return c.redirect(
        new URL("/checkout?error=missing_params", c.req.url).toString(),
      )
    }
    const target = await capturePayPalRedirectUrl(c.req.url, token, orderId)
    return c.redirect(target)
  })

  router.post("/payments/paypal/capture", async (c, next) => {
    const token = c.req.query("token")
    const orderId = c.req.query("order_id")
    if (token && orderId) {
      const target = await capturePayPalRedirectUrl(c.req.url, token, orderId)
      return c.redirect(target)
    }
    await next()
    return undefined
  })

  // Safaricom Daraja callback (raw Daraja payload, always acks 200)
  router.post("/payments/mpesa/callback", async c => {
    let rawBody: unknown
    try {
      rawBody = await c.req.json()
    } catch (error) {
      console.error("Invalid M-Pesa callback JSON:", error)
      return c.json({ ResultCode: 0, ResultDesc: "Accepted" }, 200)
    }

    if (!isValidMpesaCallbackPayload(rawBody)) {
      console.error("Malformed M-Pesa callback payload")
      return c.json({ ResultCode: 0, ResultDesc: "Accepted" }, 200)
    }

    const ack = await handleMpesaCallback(
      c.req.raw.headers,
      rawBody as STKCallback,
    )
    return c.json(mpesaAckResponseSchema.parse(ack), 200)
  })

  return router
    .openapi(paypalCreateRoute, async c => {
      const { order_id } = c.req.valid("json")
      return c.json(
        await runEffectOrThrow(
          createPayPalCheckoutEffect(order_id),
          c.req.path,
        ),
        200,
      )
    })
    .openapi(paypalCaptureRoute, async c => {
      const { paypal_order_id, order_id } = c.req.valid("json")
      return c.json(
        await runEffectOrThrow(
          capturePayPalApiEffect(paypal_order_id, order_id),
          c.req.path,
        ),
        200,
      )
    })
    .openapi(mpesaStkPushRoute, async c => {
      const { phone, order_id } = c.req.valid("json")
      return c.json(
        await runEffectOrThrow(
          initiateMpesaStkEffect(phone, order_id),
          c.req.path,
        ),
        200,
      )
    })
    .openapi(mpesaStatusRoute, async c => {
      const { checkoutRequestId } = c.req.valid("query")
      return c.json(
        await runEffectOrThrow(
          getMpesaStatusEffect(checkoutRequestId),
          c.req.path,
        ),
        200,
      )
    })
}
