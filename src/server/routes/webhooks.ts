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
    const rawPayload: unknown = await c.req.raw
      .clone()
      .json()
      .catch((err: unknown) => {
        console.warn("Failed to read raw PayPal webhook JSON; falling back", {
          error: err,
        })
        return payload
      })
    return c.json(
      await runEffectOrThrow(
        handlePaypalWebhookEffect(payload, rawPayload),
        c.req.path,
      ),
      200,
    )
  })
}
