import { describe, expect, test } from "bun:test"
import { Effect, RateLimitError } from "@lib/effect"
import { createApp } from "./app"
import { runEffectOrThrow } from "./effectHttp"

describe("Hono OpenAPI shell", () => {
  test("GET /api/health returns 200 ok", async () => {
    const app = createApp()
    const res = await app.request("/api/health")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })

  test("GET /api/openapi.json returns OpenAPI 3.1 document with mounted routes and nullable types", async () => {
    const app = createApp()
    const res = await app.request("/api/openapi.json")
    expect(res.status).toBe(200)
    const doc = (await res.json()) as {
      openapi: string
      paths: Record<string, unknown>
    }
    expect(doc.openapi).toBe("3.1.0")
    expect(doc.paths["/api/health"]).toBeDefined()
    expect(doc.paths["/api/newsletter"]).toBeDefined()
    expect(doc.paths["/api/revalidate"]).toBeDefined()
    expect(doc.paths["/api/search/suggestions"]).toBeDefined()
    expect(doc.paths["/api/payments/paypal/create"]).toBeDefined()
    expect(doc.paths["/api/payments/mpesa/stkpush"]).toBeDefined()
    expect(doc.paths["/api/webhooks/paypal"]).toBeDefined()

    const couponPath = doc.paths["/api/orders/{id}/coupon"] as {
      post: {
        requestBody: {
          content: {
            "application/json": {
              schema: { properties: { code: { type: string[] } } }
            }
          }
        }
      }
    }
    expect(
      couponPath.post.requestBody.content["application/json"].schema.properties
        .code.type,
    ).toEqual(["string", "null"])

    const mpesaStatusPath = doc.paths["/api/payments/mpesa/status"] as {
      get: {
        responses: {
          "200": {
            content: {
              "application/json": {
                schema: {
                  properties: { MpesaReceiptNumber: { type: string[] } }
                }
              }
            }
          }
        }
      }
    }
    expect(
      mpesaStatusPath.get.responses["200"].content["application/json"].schema
        .properties.MpesaReceiptNumber.type,
    ).toEqual(["string", "null"])
  })

  test("returns JSON 400 on invalid JSON body", async () => {
    const app = createApp()
    const res = await app.request("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid-json",
    })
    expect(res.status).toBe(400)
    expect(res.headers.get("content-type")).toContain("application/json")
    const body = (await res.json()) as { error?: string }
    expect(typeof body.error).toBe("string")
  })

  test("returns JSON 404 on unknown route and method mismatch", async () => {
    const app = createApp()
    const unknownRes = await app.request("/api/does-not-exist")
    expect(unknownRes.status).toBe(404)
    expect(unknownRes.headers.get("content-type")).toContain("application/json")
    expect(await unknownRes.json()).toEqual({ error: "Not found" })

    const mismatchRes = await app.request("/api/health", { method: "POST" })
    expect(mismatchRes.status).toBe(404)
    expect(mismatchRes.headers.get("content-type")).toContain(
      "application/json",
    )
    expect(await mismatchRes.json()).toEqual({ error: "Not found" })
  })

  test("preserves Retry-After header and retryAfterSeconds on 429 HTTPException", async () => {
    const app = createApp()
    app.get("/test-rate-limit", async c => {
      await runEffectOrThrow(
        Effect.fail(
          new RateLimitError({
            message: "Too many requests",
            retryAfterSeconds: 42,
          }),
        ),
        c.req.path,
      )
      return c.json({ ok: true })
    })
    const res = await app.request("/api/test-rate-limit")
    expect(res.status).toBe(429)
    expect(res.headers.get("Retry-After")).toBe("42")
    expect(await res.json()).toEqual({
      error: "Too many requests",
      retryAfterSeconds: 42,
    })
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
    const req = new Request("https://pedie.ke/api/test-csrf", {
      method: "POST",
    })
    req.headers.get = (name: string) => {
      const key = name.toLowerCase()
      if (key === "origin") return "https://pedie.ke"
      if (key === "host") return "pedie.ke"
      return null
    }
    const res = await app.fetch(req)
    expect(res.status).toBe(200)
  })

  test("rejects cookie-authenticated mutating requests missing origin and sec-fetch-site", async () => {
    const app = createApp()
    app.post("/test-csrf-cookie", c => c.json({ ok: true }))
    const req = new Request("https://pedie.ke/api/test-csrf-cookie", {
      method: "POST",
    })
    req.headers.get = (name: string) => {
      const key = name.toLowerCase()
      if (key === "cookie") return "sb-session=abc"
      if (key === "host") return "pedie.ke"
      return null
    }
    const res = await app.fetch(req)
    expect(res.status).toBe(403)
  })
})
