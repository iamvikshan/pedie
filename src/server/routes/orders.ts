import { OpenAPIHono, createRoute } from "@hono/zod-openapi"
import {
  addOrderItemRequestSchema,
  apiErrorResponses,
  applyCouponRequestSchema,
  claimOrdersResponseSchema,
  contactSchema,
  cookieMutationOriginParameter,
  orderIdParamSchema,
  orderItemIdParamSchema,
  postalAddressSchema,
  submitOrderResponseSchema,
  successResponseSchema,
} from "@schemas/api"
import { runEffectOrThrow, validationDefaultHook } from "../effectHttp"
import { resendPaymentReceiptEffect } from "../services/notifications"
import {
  addOrderItemEffect,
  applyCouponEffect,
  cancelOrderEffect,
  claimGuestOrdersEffect,
  removeOrderItemEffect,
  submitOrderEffect,
  updateDraftContactEffect,
  updateDraftShippingEffect,
} from "../services/orders"

const addOrderItemRoute = createRoute({
  method: "post",
  path: "/orders/items",
  parameters: [cookieMutationOriginParameter],
  request: {
    body: {
      content: { "application/json": { schema: addOrderItemRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Added item to bag",
      content: { "application/json": { schema: successResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const removeOrderItemRoute = createRoute({
  method: "delete",
  path: "/orders/items/{id}",
  parameters: [cookieMutationOriginParameter],
  request: { params: orderItemIdParamSchema },
  responses: {
    200: {
      description: "Removed item from bag",
      content: { "application/json": { schema: successResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const updateContactRoute = createRoute({
  method: "patch",
  path: "/orders/{id}/contact",
  parameters: [cookieMutationOriginParameter],
  request: {
    params: orderIdParamSchema,
    body: {
      content: { "application/json": { schema: contactSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Updated draft contact details",
      content: { "application/json": { schema: successResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const updateShippingRoute = createRoute({
  method: "patch",
  path: "/orders/{id}/shipping",
  parameters: [cookieMutationOriginParameter],
  request: {
    params: orderIdParamSchema,
    body: {
      content: { "application/json": { schema: postalAddressSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Updated draft shipping address",
      content: { "application/json": { schema: successResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const applyCouponRoute = createRoute({
  method: "post",
  path: "/orders/{id}/coupon",
  parameters: [cookieMutationOriginParameter],
  request: {
    params: orderIdParamSchema,
    body: {
      content: { "application/json": { schema: applyCouponRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Applied or cleared bag coupon",
      content: { "application/json": { schema: successResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const submitOrderRoute = createRoute({
  method: "post",
  path: "/orders/{id}/submit",
  parameters: [cookieMutationOriginParameter],
  request: { params: orderIdParamSchema },
  responses: {
    200: {
      description: "Submitted bag to payment_due",
      content: { "application/json": { schema: submitOrderResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const cancelOrderRoute = createRoute({
  method: "post",
  path: "/orders/{id}/cancel",
  parameters: [cookieMutationOriginParameter],
  request: { params: orderIdParamSchema },
  responses: {
    200: {
      description: "Cancelled payment_due order",
      content: { "application/json": { schema: successResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const claimOrdersRoute = createRoute({
  method: "post",
  path: "/orders/claim",
  description:
    "Requires a signed-in Supabase session cookie. Include store_session to identify the guest orders to claim. For cookie-authenticated requests, send origin evidence accepted by the origin guard: an allowed Origin, Sec-Fetch-Site of same-origin or none, or an allowed Referer, in that order.",
  security: [{ sessionCookie: [] }],
  parameters: [
    {
      in: "header",
      name: "Origin",
      required: true,
      schema: { type: "string" },
      description: "Origin evidence for clients that set it explicitly.",
    },
  ],
  responses: {
    200: {
      description: "Claimed guest orders for signed-in user",
      content: { "application/json": { schema: claimOrdersResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const resendReceiptRoute = createRoute({
  method: "post",
  path: "/orders/{id}/receipt/resend",
  parameters: [cookieMutationOriginParameter],
  request: { params: orderIdParamSchema },
  responses: {
    200: {
      description: "Resent payment confirmation receipt",
      content: { "application/json": { schema: successResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

export function createOrderRoutes() {
  return new OpenAPIHono({
    defaultHook: validationDefaultHook,
  })
    .openapi(addOrderItemRoute, async c => {
      const { offer_id, quantity } = c.req.valid("json")
      return c.json(
        await runEffectOrThrow(
          addOrderItemEffect(offer_id, quantity),
          c.req.path,
        ),
        200,
      )
    })
    .openapi(removeOrderItemRoute, async c => {
      const { id } = c.req.valid("param")
      return c.json(
        await runEffectOrThrow(removeOrderItemEffect(id), c.req.path),
        200,
      )
    })
    .openapi(updateContactRoute, async c => {
      const { id } = c.req.valid("param")
      const { contact_email, contact_phone } = c.req.valid("json")
      return c.json(
        await runEffectOrThrow(
          updateDraftContactEffect(id, contact_email, contact_phone),
          c.req.path,
        ),
        200,
      )
    })
    .openapi(updateShippingRoute, async c => {
      const { id } = c.req.valid("param")
      const address = c.req.valid("json")
      return c.json(
        await runEffectOrThrow(
          updateDraftShippingEffect(id, address),
          c.req.path,
        ),
        200,
      )
    })
    .openapi(applyCouponRoute, async c => {
      const { id } = c.req.valid("param")
      const { code } = c.req.valid("json")
      return c.json(
        await runEffectOrThrow(applyCouponEffect(id, code), c.req.path),
        200,
      )
    })
    .openapi(submitOrderRoute, async c => {
      const { id } = c.req.valid("param")
      return c.json(
        await runEffectOrThrow(submitOrderEffect(id), c.req.path),
        200,
      )
    })
    .openapi(cancelOrderRoute, async c => {
      const { id } = c.req.valid("param")
      return c.json(
        await runEffectOrThrow(cancelOrderEffect(id), c.req.path),
        200,
      )
    })
    .openapi(claimOrdersRoute, async c => {
      return c.json(
        await runEffectOrThrow(claimGuestOrdersEffect(), c.req.path),
        200,
      )
    })
    .openapi(resendReceiptRoute, async c => {
      const { id } = c.req.valid("param")
      return c.json(
        await runEffectOrThrow(resendPaymentReceiptEffect(id), c.req.path),
        200,
      )
    })
}
