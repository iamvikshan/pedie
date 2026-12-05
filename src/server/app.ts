import { validationDefaultHook } from "./effectHttp"
import { OpenAPIHono, createRoute } from "@hono/zod-openapi"
import { HTTPException } from "hono/http-exception"
import { SITE_URL } from "@/config"
import { healthResponseSchema } from "@schemas/api"
import { createCatalogRoutes } from "./routes/catalog"
import { createOpsRoutes } from "./routes/ops"
import { createOrderRoutes } from "./routes/orders"
import { createPaymentRoutes } from "./routes/payments"
import { createWebhookRoutes } from "./routes/webhooks"

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])
const CSRF_EXEMPT_PREFIXES = ["/api/webhooks/", "/api/payments/mpesa/callback"]

function getRequestOrigin(request: Request): string {
  const parsed = new URL(request.url)
  const host = request.headers.get("host") ?? parsed.host
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
  const protocol = forwardedProto ? `${forwardedProto}:` : parsed.protocol
  return `${protocol}//${host}`
}

function matchesAllowedOrigin(
  candidateOrigin: string,
  requestOrigin: string,
): boolean {
  if (candidateOrigin === requestOrigin) return true
  if (SITE_URL && URL.canParse(SITE_URL)) {
    return new URL(SITE_URL).origin === candidateOrigin
  }
  return false
}

function isAllowedOrigin(request: Request): boolean {
  const requestOrigin = getRequestOrigin(request)
  const origin = request.headers.get("origin")
  if (origin) {
    if (!URL.canParse(origin)) return false
    return matchesAllowedOrigin(new URL(origin).origin, requestOrigin)
  }
  const fetchSite = request.headers.get("sec-fetch-site")
  if (fetchSite) {
    return fetchSite === "same-origin" || fetchSite === "none"
  }
  const referer = request.headers.get("referer")
  if (referer && URL.canParse(referer)) {
    return matchesAllowedOrigin(new URL(referer).origin, requestOrigin)
  }
  return !request.headers.get("cookie")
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
    defaultHook: validationDefaultHook,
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
    if (
      path === "/api/payments/paypal/capture" &&
      c.req.query("token") &&
      c.req.query("order_id")
    ) {
      await next()
      return
    }
    if (
      c.req.header("authorization")?.startsWith("Bearer ") &&
      !c.req.header("cookie")
    ) {
      await next()
      return
    }
    if (!isAllowedOrigin(c.req.raw)) {
      return c.json({ error: "Forbidden origin" }, 403)
    }
    await next()
    return
  })

  const routes = base
    .openapi(healthRoute, c => c.json({ ok: true }, 200))
    .route("/", createOpsRoutes())
    .route("/", createCatalogRoutes())
    .route("/", createOrderRoutes())
    .route("/", createPaymentRoutes())
    .route("/", createWebhookRoutes())

  routes.onError((err, c) => {
    if (err instanceof HTTPException) {
      // Preserve prebuilt JSON responses (e.g. runEffectOrThrow 429 Retry-After).
      if (err.res) {
        return err.getResponse()
      }
      return c.json({ error: err.message || "Request failed" }, err.status)
    }
    if (err instanceof SyntaxError) {
      return c.json({ error: "Invalid JSON" }, 400)
    }
    console.error({
      error: err,
      context: {
        function: "app.onError",
        path: c.req.path,
        method: c.req.method,
      },
    })
    return c.json({ error: "Internal server error" }, 500)
  })

  routes.notFound(c => c.json({ error: "Not found" }, 404))

  routes.openAPIRegistry.registerComponent(
    "securitySchemes",
    "revalidationSecret",
    {
      type: "apiKey",
      in: "header",
      name: "x-revalidation-secret",
    },
  )
  routes.openAPIRegistry.registerComponent("securitySchemes", "outboxSecret", {
    type: "apiKey",
    in: "header",
    name: "x-outbox-secret",
  })
  routes.openAPIRegistry.registerComponent("securitySchemes", "outboxBearer", {
    type: "http",
    scheme: "bearer",
  })

  routes.openAPIRegistry.registerComponent("securitySchemes", "sessionCookie", {
    type: "apiKey",
    in: "header",
    name: "Cookie",
    description:
      "Full Cookie header containing the signed-in Supabase session (sb-<project-ref>-auth-token or its numbered chunks), the guest store_session cookie, or both, as required by the operation.",
  })

  routes.doc31("/openapi.json", {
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
