import { contactSchema, postalAddressSchema } from "@schemas/checkout"
import {
  publicOrderItemsInsertSchema,
  publicOrderItemsRowSchema,
  publicOrdersRowSchema,
  z,
} from "@schemas/supazod"

export const apiErrorSchema = z.object({
  error: z.string(),
})

export const apiErrorResponses = {
  400: {
    description: "Bad request or validation error",
    content: { "application/json": { schema: apiErrorSchema } },
  },
  401: {
    description: "Unauthorized",
    content: { "application/json": { schema: apiErrorSchema } },
  },
  403: {
    description: "Forbidden",
    content: { "application/json": { schema: apiErrorSchema } },
  },
  404: {
    description: "Resource not found",
    content: { "application/json": { schema: apiErrorSchema } },
  },
  409: {
    description: "Conflict",
    content: { "application/json": { schema: apiErrorSchema } },
  },
  429: {
    description: "Rate limit exceeded",
    headers: z.object({
      "Retry-After": z.string().optional(),
    }),
    content: {
      "application/json": {
        schema: apiErrorSchema.extend({
          retryAfterSeconds: z.number().int().nonnegative().optional(),
        }),
      },
    },
  },
  500: {
    description: "Internal server error",
    content: { "application/json": { schema: apiErrorSchema } },
  },
  502: {
    description: "Upstream gateway error",
    content: { "application/json": { schema: apiErrorSchema } },
  },
  503: {
    description: "Service unavailable",
    content: { "application/json": { schema: apiErrorSchema } },
  },
} as const

export const healthResponseSchema = z.object({
  ok: z.boolean(),
})

export const newsletterRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email({ pattern: z.regexes.html5Email }))
    .openapi({ format: "email" }),
})

export const newsletterResponseSchema = z.object({
  success: z.boolean(),
})

export const newsletterMutationResultSchema = z.object({
  error: z
    .object({
      code: z.string(),
      message: z.string(),
    })
    .nullable(),
})

export const cookieMutationOriginParameter = {
  in: "header",
  name: "Origin",
  required: false,
  schema: { type: "string" },
  description:
    "Send an allowed Origin with session cookies. Without an Origin header, Sec-Fetch-Site or Referer evidence is accepted instead.",
} as const

export const requiredCookieMutationOriginParameter = {
  ...cookieMutationOriginParameter,
  required: true,
} as const

export const revalidateRequestSchema = z
  .object({
    path: z.string().min(1).optional(),
    tag: z.string().min(1).optional(),
    type: z.enum(["page", "layout"]).optional(),
  })
  .refine(data => Boolean(data.path ?? data.tag), {
    message: "Provide path or tag",
  })
  .openapi({ anyOf: [{ required: ["path"] }, { required: ["tag"] }] })

export const revalidateResponseSchema = z.object({
  revalidated: z.boolean(),
  tag: z.string().optional(),
  path: z.string().optional(),
})

export const searchSuggestionsQuerySchema = z.object({
  q: z.string().optional(),
})

export const orderIdParamSchema = z.object({
  id: publicOrdersRowSchema.shape.id,
})

export const orderItemIdParamSchema = z.object({
  id: publicOrderItemsRowSchema.shape.id,
})

export const addOrderItemRequestSchema = z.object({
  offer_id: publicOrderItemsInsertSchema.shape.offer_id,
  quantity: publicOrderItemsInsertSchema.shape.quantity
    .refine(
      n => Number.isInteger(n) && n > 0,
      "Quantity must be a positive integer",
    )
    .default(1),
})

export const applyCouponRequestSchema = z.object({
  code: z.string().nullable(),
})

export const successResponseSchema = z.object({
  success: z.boolean(),
})

export const submitOrderResponseSchema = z.object({
  success: z.boolean(),
  orderId: publicOrdersRowSchema.shape.id,
})

export const claimOrdersResponseSchema = z.object({
  success: z.boolean(),
  claimed: z.number().int().nonnegative(),
})

export const outboxDrainRequestSchema = z.object({
  limit: z.number().int().min(1).max(100).optional(),
})

export const outboxDrainResponseSchema = z.object({
  claimed: z.number().int().nonnegative(),
  sent: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
})

export { contactSchema, postalAddressSchema }
