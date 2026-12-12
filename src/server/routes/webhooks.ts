import { OpenAPIHono, createRoute } from "@hono/zod-openapi"
import { apiErrorResponses } from "@schemas/api"
import {
  paypalWebhookResponseSchema,
  paypalWebhookSchema,
} from "@schemas/payment"
import { runEffectOrThrow } from "../effectHttp"
import { handlePaypalWebhookEffect } from "../services/payments"

const paypalWebhookRoute = createRoute({
  method: "post",
  path: "/webhooks/paypal",
  // Document the headers without changing how the verifier rejects a request.
  parameters: [
    "paypal-auth-algo",
    "paypal-cert-url",
    "paypal-transmission-id",
    "paypal-transmission-sig",
    "paypal-transmission-time",
  ].map(name => ({
    in: "header",
    name,
    required: true,
    schema: { type: "string" },
  })),
  request: {
    body: {
      content: { "application/json": { schema: paypalWebhookSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "PayPal webhook processed",
      content: {
        "application/json": { schema: paypalWebhookResponseSchema },
      },
    },
    ...apiErrorResponses,
  },
})

export function createWebhookRoutes() {
  return new OpenAPIHono({
    defaultHook: (result, c) => {
      if (!result.success) {
        return c.json({ error: "Invalid webhook payload structure." }, 400)
      }
      return undefined
    },
  }).openapi(paypalWebhookRoute, async c => {
    const payload = c.req.valid("json")
    const rawPayload: unknown = await c.req.json()
    return c.json(
      await runEffectOrThrow(
        handlePaypalWebhookEffect(c.req.raw.headers, payload, rawPayload),
        c.req.path,
      ),
      200,
    )
  })
}
