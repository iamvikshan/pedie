import type { Context } from "hono"
import { HTTPException } from "hono/http-exception"
import {
  Cause,
  Effect,
  Exit,
  Layer,
  RateLimitError,
  RateLimiterService,
  ServiceUnavailableError,
  SupabaseAdmin,
  type AppError,
  type RateLimitWindow,
} from "@lib/effect"
import { createRateLimiter } from "@lib/security/rateLimit"
import { createAdminClient } from "@lib/supabase/admin"

const rateLimiters = new Map<string, ReturnType<typeof createRateLimiter>>()

function getOrCreateLimiter(
  prefix: string,
  requests: number,
  window: RateLimitWindow,
) {
  const cacheKey = `${prefix}:${requests}:${window}`
  let limiter = rateLimiters.get(cacheKey)
  if (!limiter) {
    limiter = createRateLimiter(prefix, { requests, window })
    rateLimiters.set(cacheKey, limiter)
  }
  return limiter
}

export const SupabaseAdminLive = Layer.succeed(SupabaseAdmin, createAdminClient)

export const RateLimiterServiceLive = Layer.succeed(RateLimiterService, {
  limit: (prefix, key, requests, window) =>
    Effect.tryPromise({
      try: () => getOrCreateLimiter(prefix, requests, window).limit(key),
      catch: err => {
        console.error("Rate limiter request failed", {
          error: err,
          context: { function: "RateLimiterServiceLive.limit", prefix },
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
    ),
})

export const AppServicesLive = Layer.mergeAll(
  SupabaseAdminLive,
  RateLimiterServiceLive,
)

export function validationDefaultHook(
  result:
    | { success: true; data: unknown }
    | { success: false; error: { issues: { message?: string }[] } },
  c: Context,
) {
  if (!result.success) {
    return c.json(
      {
        error: result.error.issues[0]?.message ?? "Invalid request payload.",
      },
      400,
    )
  }
  return undefined
}

function errorToHttp(err: AppError) {
  switch (err._tag) {
    case "BadRequestError":
      return { status: 400 as const, message: err.message }
    case "UnauthorizedError":
      return { status: 401 as const, message: err.message }
    case "ForbiddenError":
      return { status: 403 as const, message: err.message }
    case "NotFoundError":
      return { status: 404 as const, message: `${err.resource} not found` }
    case "ConflictError":
      return { status: 409 as const, message: err.message }
    case "RateLimitError":
      return { status: 429 as const, message: err.message }
    case "GatewayError":
      return {
        status: 502 as const,
        message: "Payment gateway error. Please try again.",
      }
    case "ServiceUnavailableError":
      return { status: 503 as const, message: err.message }
    // ValidationError is strictly for DB/RPC output schema parsing; client input is handled by validationDefaultHook.
    case "SupabaseQueryError":
      if (err.code === "PAYMENT_RECONCILIATION_REQUIRED") {
        return { status: 500 as const, message: err.message }
      }
      return { status: 500 as const, message: "Internal server error" }
    case "ValidationError":
    case "SupabaseRPCError":
      return { status: 500 as const, message: "Internal server error" }
  }
}

export async function runEffectOrThrow<T>(
  effect: Effect.Effect<T, AppError, SupabaseAdmin | RateLimiterService>,
  path = "unknown",
): Promise<T> {
  const exit = await Effect.runPromiseExit(
    effect.pipe(Effect.provide(AppServicesLive)),
  )
  if (Exit.isSuccess(exit)) {
    return exit.value
  }

  const failure = Cause.findErrorOption(exit.cause)
  if (failure._tag === "Some") {
    const err = failure.value
    const mapped = errorToHttp(err)
    if (mapped.status >= 500) {
      const logError =
        err._tag === "ValidationError"
          ? { schema: err.schema, message: err.message }
          : err
      console.error({
        error: logError,
        context: {
          function: "runEffectOrThrow",
          path,
          tag: err._tag,
        },
      })
    }
    const payload: Record<string, unknown> = { error: mapped.message }
    const headers: Record<string, string> = {}
    if (err._tag === "RateLimitError" && err.retryAfterSeconds !== undefined) {
      payload.retryAfterSeconds = err.retryAfterSeconds
      headers["Retry-After"] = String(err.retryAfterSeconds)
    }
    if (
      err._tag === "SupabaseQueryError" &&
      err.code === "PAYMENT_RECONCILIATION_REQUIRED"
    ) {
      payload.code = err.code
      if (typeof err.context?.attemptId === "string") {
        payload.attemptId = err.context.attemptId
      }
      if (typeof err.context?.checkoutRequestId === "string") {
        payload.checkoutRequestId = err.context.checkoutRequestId
      }
    }
    throw new HTTPException(mapped.status, {
      res: Response.json(payload, { status: mapped.status, headers }),
    })
  }

  console.error({
    error: Cause.pretty(exit.cause),
    context: {
      function: "runEffectOrThrow",
      path,
      tag: "Defect",
    },
  })
  throw new HTTPException(500, {
    res: Response.json({ error: "Internal server error" }, { status: 500 }),
  })
}
