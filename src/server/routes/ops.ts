import { OpenAPIHono, createRoute } from "@hono/zod-openapi"
import { revalidatePath, revalidateTag } from "next/cache"
import {
  BadRequestError,
  Effect,
  RateLimitError,
  ServiceUnavailableError,
  SupabaseQueryError,
  UnauthorizedError,
} from "@lib/effect"
import { createRateLimiter } from "@lib/security/rateLimit"
import { createAdminClient } from "@lib/supabase/admin"
import {
  apiErrorResponses,
  newsletterMutationResultSchema,
  newsletterRequestSchema,
  newsletterResponseSchema,
  outboxDrainRequestSchema,
  outboxDrainResponseSchema,
  revalidateRequestSchema,
  revalidateResponseSchema,
} from "@schemas/api"
import { runEffectOrThrow, validationDefaultHook } from "../effectHttp"
import { drainPaymentOutboxEffect } from "../services/notifications"

const newsletterRateLimiter = createRateLimiter("newsletter", {
  requests: 10,
  window: "1 m",
})

function timingSafeEqualString(a: string | undefined, b: string): boolean {
  if (!a) return false
  const encoder = new TextEncoder()
  const bufA = encoder.encode(a)
  const bufB = encoder.encode(b)
  const len = Math.max(bufA.length, bufB.length)
  let diff = bufA.length ^ bufB.length
  for (let i = 0; i < len; i += 1) {
    diff |= (bufA[i] ?? 0) ^ (bufB[i] ?? 0)
  }
  return diff === 0
}

type NewsletterTableClient = {
  from: (table: "newsletter_subscribers") => {
    upsert: (
      values: { email: string; status: string },
      options: { onConflict: string; ignoreDuplicates: boolean },
    ) => PromiseLike<unknown>
  }
}

function nonEmpty(value: string | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed !== undefined && trimmed.length > 0 ? trimmed : null
}

export function extractClientIp(
  getHeader: (name: string) => string | undefined,
): string {
  return (
    nonEmpty(getHeader("x-forwarded-for")?.split(",")[0]) ??
    nonEmpty(getHeader("x-real-ip")) ??
    "unknown"
  )
}

async function upsertNewsletterSubscriber(email: string) {
  // INTENTIONAL: newsletter_subscribers is not in generated types/supabase.ts yet
  const supabase = createAdminClient() as unknown as NewsletterTableClient
  const raw = await supabase
    .from("newsletter_subscribers")
    .upsert(
      { email, status: "subscribed" },
      { onConflict: "email", ignoreDuplicates: true },
    )
  return newsletterMutationResultSchema.parse(raw)
}

const newsletterRoute = createRoute({
  method: "post",
  path: "/newsletter",
  request: {
    body: {
      content: { "application/json": { schema: newsletterRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Subscribed email to newsletter",
      content: { "application/json": { schema: newsletterResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const revalidateRoute = createRoute({
  method: "post",
  path: "/revalidate",
  request: {
    body: {
      content: { "application/json": { schema: revalidateRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Cache revalidated",
      content: { "application/json": { schema: revalidateResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

const outboxDrainRoute = createRoute({
  method: "post",
  path: "/ops/outbox/drain",
  request: {
    body: {
      content: { "application/json": { schema: outboxDrainRequestSchema } },
      required: false,
    },
  },
  responses: {
    200: {
      description: "Drained due payment outbox jobs",
      content: { "application/json": { schema: outboxDrainResponseSchema } },
    },
    ...apiErrorResponses,
  },
})

export function createOpsRoutes() {
  return new OpenAPIHono({
    defaultHook: validationDefaultHook,
  })
    .openapi(newsletterRoute, async c => {
      const { email } = c.req.valid("json")
      const ip = extractClientIp(name => c.req.header(name))

      const program = Effect.gen(function* () {
        const { success } = yield* Effect.tryPromise({
          try: () => newsletterRateLimiter.limit(ip),
          catch: err => {
            console.error({
              error: err,
              context: {
                function: "newsletterRoute",
                condition: "rate limiter unavailable",
              },
            })
            return new ServiceUnavailableError({
              message: "Service temporarily unavailable.",
            })
          },
        })
        if (!success) {
          return yield* Effect.fail(
            new RateLimitError({ message: "Too many requests" }),
          )
        }

        const result = yield* Effect.tryPromise({
          try: () => upsertNewsletterSubscriber(email),
          catch: err =>
            new SupabaseQueryError({
              table: "newsletter_subscribers",
              code: "UNKNOWN",
              message: String(err),
            }),
        })
        if (result.error) {
          return yield* Effect.fail(
            new SupabaseQueryError({
              table: "newsletter_subscribers",
              code: result.error.code,
              message: result.error.message,
            }),
          )
        }
        return { success: true }
      })

      return c.json(await runEffectOrThrow(program, c.req.path), 200)
    })
    .openapi(revalidateRoute, async c => {
      const expected = process.env.REVALIDATION_SECRET
      const provided = c.req.header("x-revalidation-secret")
      const { path, tag, type = "page" } = c.req.valid("json")

      const program = Effect.gen(function* () {
        if (!expected) {
          return yield* Effect.fail(
            new ServiceUnavailableError({
              message: "Revalidation secret not configured",
            }),
          )
        }
        if (!timingSafeEqualString(provided, expected)) {
          return yield* Effect.fail(
            new UnauthorizedError({ message: "Invalid secret" }),
          )
        }
        if (tag) {
          revalidateTag(tag, { expire: 0 })
          return { revalidated: true, tag }
        }
        if (path) {
          revalidatePath(path, type)
          return { revalidated: true, path }
        }
        return { revalidated: false }
      })

      return c.json(await runEffectOrThrow(program, c.req.path), 200)
    })
    .openapi(outboxDrainRoute, async c => {
      const expected =
        process.env.OUTBOX_DRAIN_SECRET ?? process.env.CRON_SECRET
      const authHeader = c.req.header("authorization")
      const bearer = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : undefined
      const provided = c.req.header("x-outbox-secret") ?? bearer
      const rawText = await c.req.text()

      const program = Effect.gen(function* () {
        let limit = 10
        if (rawText.trim()) {
          let parsedJson: unknown
          try {
            parsedJson = JSON.parse(rawText)
          } catch (error) {
            console.error({
              error,
              context: {
                function: "outboxDrainRoute",
                condition: "invalid JSON body",
              },
            })
            return yield* Effect.fail(
              new BadRequestError({ message: "Invalid request payload." }),
            )
          }
          const validated = outboxDrainRequestSchema.safeParse(parsedJson)
          if (!validated.success) {
            return yield* Effect.fail(
              new BadRequestError({ message: "Invalid request payload." }),
            )
          }
          limit = validated.data.limit ?? 10
        }
        if (!expected) {
          return yield* Effect.fail(
            new ServiceUnavailableError({
              message: "Outbox drain secret not configured",
            }),
          )
        }
        if (!timingSafeEqualString(provided, expected)) {
          return yield* Effect.fail(
            new UnauthorizedError({ message: "Invalid secret" }),
          )
        }
        return yield* drainPaymentOutboxEffect(limit)
      })

      return c.json(await runEffectOrThrow(program, c.req.path), 200)
    })
}
