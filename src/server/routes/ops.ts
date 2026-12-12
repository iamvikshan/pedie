import { OpenAPIHono, createRoute } from "@hono/zod-openapi"
import { revalidatePath, revalidateTag } from "next/cache"
import {
  Effect,
  RateLimitError,
  ServiceUnavailableError,
  UnauthorizedError,
  queryEffect,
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
    ) => Promise<unknown>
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

function upsertNewsletterSubscriberEffect(email: string) {
  // INTENTIONAL: newsletter_subscribers is not in generated types/supabase.ts yet
  const supabase = createAdminClient() as unknown as NewsletterTableClient
  return queryEffect(
    "newsletter_subscribers",
    supabase
      .from("newsletter_subscribers")
      .upsert(
        { email, status: "subscribed" },
        { onConflict: "email", ignoreDuplicates: true },
      )
      .then(raw => {
        const parsed = newsletterMutationResultSchema.parse(raw)
        return {
          data: parsed.error ? null : (true as const),
          error: parsed.error
            ? { code: parsed.error.code, message: parsed.error.message }
            : null,
        }
      }),
  )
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
  security: [{ revalidationSecret: [] }],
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
  security: [{ outboxSecret: [] }, { outboxBearer: [] }],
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
  const router = new OpenAPIHono({
    defaultHook: validationDefaultHook,
  })
  router.use("/ops/outbox/drain", async (c, next) => {
    if (c.req.method === "POST") {
      const rawText = await c.req.text()
      if (!rawText.trim()) {
        const headers = new Headers(c.req.raw.headers)
        headers.set("content-type", "application/json")
        c.req.raw = new Request(c.req.raw.url, {
          method: c.req.raw.method,
          headers,
          body: "{}",
        })
        c.req.bodyCache = {}
      }
    }
    await next()
  })
  return router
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

        yield* upsertNewsletterSubscriberEffect(email)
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
      const provided = c.req.header("x-outbox-secret")
      const { limit = 10 } = c.req.valid("json")

      const program = Effect.gen(function* () {
        if (!expected) {
          return yield* Effect.fail(
            new ServiceUnavailableError({
              message: "Outbox drain secret not configured",
            }),
          )
        }
        if (
          !timingSafeEqualString(provided, expected) &&
          !timingSafeEqualString(bearer, expected)
        ) {
          return yield* Effect.fail(
            new UnauthorizedError({ message: "Invalid secret" }),
          )
        }
        return yield* drainPaymentOutboxEffect(limit)
      })

      return c.json(await runEffectOrThrow(program, c.req.path), 200)
    })
}
