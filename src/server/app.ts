import { OpenAPIHono, createRoute } from "@hono/zod-openapi"
import type { Context } from "hono"
import type { ContentfulStatusCode } from "hono/utils/http-status"
import { SITE_URL } from "@/config"
import { Cause, Effect, Exit, type AppError } from "@lib/effect"
import { healthResponseSchema } from "@schemas/api"

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])
const CSRF_EXEMPT_PREFIXES = ["/api/webhooks/", "/api/payments/mpesa/callback"]

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin")
  if (origin) {
    if (!URL.canParse(origin)) return false
    const originHost = new URL(origin).host
    const requestHost = request.headers.get("host") ?? new URL(request.url).host
    if (originHost === requestHost) return true
    if (SITE_URL && URL.canParse(SITE_URL)) {
      return new URL(SITE_URL).host === originHost
    }
    return false
  }
  const fetchSite = request.headers.get("sec-fetch-site")
  return !fetchSite || fetchSite === "same-origin" || fetchSite === "none"
}

function errorToHttp(err: AppError): {
  status: ContentfulStatusCode
  message: string
} {
  switch (err._tag) {
    case "BadRequestError":
    case "ValidationError":
      return { status: 400, message: err.message }
    case "UnauthorizedError":
      return { status: 401, message: err.message }
    case "ForbiddenError":
      return { status: 403, message: err.message }
    case "NotFoundError":
      return { status: 404, message: `${err.resource} not found` }
    case "ConflictError":
      return { status: 409, message: err.message }
    case "RateLimitError":
      return { status: 429, message: err.message }
    case "GatewayError":
      return { status: 502, message: err.message }
    case "ServiceUnavailableError":
      return { status: 503, message: err.message }
    case "SupabaseQueryError":
    case "SupabaseRPCError":
      return { status: 500, message: "Internal server error" }
  }
}

export async function runEffectToResponse<T>(
  c: Context,
  effect: Effect.Effect<T, AppError>,
  successStatus: ContentfulStatusCode = 200,
): Promise<Response> {
  const exit = await Effect.runPromiseExit(effect)
  if (Exit.isSuccess(exit)) {
    return c.json(exit.value, successStatus)
  }

  const failure = Cause.failureOption(exit.cause)
  if (failure._tag === "Some") {
    const err = failure.value
    const mapped = errorToHttp(err)
    if (mapped.status >= 500) {
      console.error({
        error: err,
        context: {
          function: "runEffectToResponse",
          path: c.req.path,
          tag: err._tag,
        },
      })
    }
    return c.json({ error: mapped.message }, mapped.status)
  }

  console.error({
    error: Cause.pretty(exit.cause),
    context: {
      function: "runEffectToResponse",
      path: c.req.path,
      tag: "Defect",
    },
  })
  return c.json({ error: "Internal server error" }, 500)
}

const healthRoute = createRoute({
  method: "get",
  path: "/health",
  responses: {
    200: {
      description: "Service health status",
      content: { "application/json": { schema: healthResponseSchema } },
    },
  },
})

export function createApp() {
  const base = new OpenAPIHono({
    defaultHook: (result, c) => {
      if (!result.success) {
        return c.json(
          {
            error:
              result.error.issues[0]?.message ?? "Invalid request payload.",
          },
          400,
        )
      }
      return undefined
    },
  }).basePath("/api")

  // CSRF/Origin guard for cookie-authenticated mutations; exempts webhooks and bearer clients.
  base.use("/*", async (c, next) => {
    if (!MUTATING_METHODS.has(c.req.method)) {
      await next()
      return
    }
    const path = c.req.path
    if (CSRF_EXEMPT_PREFIXES.some(prefix => path.startsWith(prefix))) {
      await next()
      return
    }
    if (c.req.header("authorization")?.startsWith("Bearer ")) {
      await next()
      return
    }
    if (!isAllowedOrigin(c.req.raw)) {
      return c.json({ error: "Forbidden origin" }, 403)
    }
    await next()
    return
  })

  const routes = base.openapi(healthRoute, c => c.json({ ok: true }, 200))

  routes.doc("/openapi.json", {
    openapi: "3.1.0",
    info: {
      title: "Pedie API",
      version: "1.0.0",
    },
  })

  return routes
}

export const app = createApp()
export type AppType = typeof app
