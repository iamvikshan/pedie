import { describe, expect, test } from "bun:test"
import { createApp } from "./app"

describe("Hono OpenAPI shell", () => {
  test("GET /api/health returns 200 ok", async () => {
    const app = createApp()
    const res = await app.request("/api/health")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })

  test("GET /api/openapi.json returns OpenAPI 3.1 document with mounted routes", async () => {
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
