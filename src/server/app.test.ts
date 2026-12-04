import { describe, expect, test } from "bun:test"
import {
  BadRequestError,
  ConflictError,
  Effect,
  ForbiddenError,
  GatewayError,
  NotFoundError,
  RateLimitError,
  ServiceUnavailableError,
  SupabaseQueryError,
  UnauthorizedError,
} from "@lib/effect"
import { createApp, runEffectToResponse } from "./app"

describe("Hono OpenAPI shell", () => {
  test("GET /api/health returns 200 ok", async () => {
    const app = createApp()
    const res = await app.request("/api/health")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })

  test("GET /api/openapi.json returns OpenAPI 3.1 document", async () => {
    const app = createApp()
    const res = await app.request("/api/openapi.json")
    expect(res.status).toBe(200)
    const doc = (await res.json()) as {
      openapi: string
      paths: Record<string, unknown>
    }
    expect(doc.openapi).toBe("3.1.0")
    expect(doc.paths["/api/health"]).toBeDefined()
  })

  test("blocks cross-origin mutating requests without Bearer token", async () => {
    const app = createApp()
    app.post("/test-csrf", c => c.json({ ok: true }))
    const req = new Request("https://pedie.ke/api/test-csrf", {
      method: "POST",
    })
    // happy-dom strips forbidden Fetch headers (origin/host) on Request construction;
    // stub headers.get to simulate an incoming server-side cross-origin request.
    req.headers.get = (name: string) => {
      const key = name.toLowerCase()
      if (key === "origin") return "https://evil.example"
      if (key === "host") return "pedie.ke"
      return null
    }
    const res = await app.fetch(req)
    expect(res.status).toBe(403)
  })

  test("allows same-origin mutating requests", async () => {
    const app = createApp()
    app.post("/test-csrf", c => c.json({ ok: true }))
    const res = await app.request("https://pedie.ke/api/test-csrf", {
      method: "POST",
      headers: {
        origin: "https://pedie.ke",
        host: "pedie.ke",
      },
    })
    expect(res.status).toBe(200)
  })
})

describe("runEffectToResponse", () => {
  test("maps domain tagged errors to expected HTTP status codes", async () => {
    const app = createApp()
    const cases = [
      { err: new BadRequestError({ message: "bad" }), status: 400 },
      { err: new UnauthorizedError({ message: "unauth" }), status: 401 },
      { err: new ForbiddenError({ message: "forbidden" }), status: 403 },
      {
        err: new NotFoundError({ resource: "order", identifier: "1" }),
        status: 404,
      },
      { err: new ConflictError({ message: "conflict" }), status: 409 },
      { err: new RateLimitError({ message: "slow down" }), status: 429 },
      {
        err: new GatewayError({ gateway: "paypal", message: "bad gateway" }),
        status: 502,
      },
      {
        err: new ServiceUnavailableError({ message: "disabled" }),
        status: 503,
      },
      {
        err: new SupabaseQueryError({
          table: "orders",
          code: "500",
          message: "internal detail",
        }),
        status: 500,
      },
    ]

    for (const [idx, item] of cases.entries()) {
      app.get(`/err-${idx}`, c => runEffectToResponse(c, Effect.fail(item.err)))
    }

    for (const [idx, item] of cases.entries()) {
      const res = await app.request(`/api/err-${idx}`)
      expect(res.status).toBe(item.status)
    }
  })
})
