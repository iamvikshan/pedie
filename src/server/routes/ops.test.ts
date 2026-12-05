import { describe, expect, test } from "bun:test"
import { createApp } from "../app"

describe("ops routes", () => {
  test("POST /api/newsletter rejects invalid email with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email" }),
    })
    expect(res.status).toBe(400)
  })

  test("POST /api/revalidate rejects invalid secret with 401", async () => {
    const prev = process.env.REVALIDATION_SECRET
    process.env.REVALIDATION_SECRET = "expected-secret"
    try {
      const app = createApp()
      const res = await app.request("/api/revalidate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-revalidation-secret": "wrong-secret",
        },
        body: JSON.stringify({ path: "/" }),
      })
      expect(res.status).toBe(401)
    } finally {
      if (prev === undefined)
        Reflect.deleteProperty(process.env, "REVALIDATION_SECRET")
      else process.env.REVALIDATION_SECRET = prev
    }
  })

  test("POST /api/revalidate rejects missing path and tag with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/revalidate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-revalidation-secret": "any",
      },
      body: JSON.stringify({}),
    })
    expect(res.status).toBe(400)
  })

  test("POST /api/ops/outbox/drain returns 503 when outbox secret is not configured", async () => {
    const prevOutbox = process.env.OUTBOX_DRAIN_SECRET
    const prevCron = process.env.CRON_SECRET
    Reflect.deleteProperty(process.env, "OUTBOX_DRAIN_SECRET")
    Reflect.deleteProperty(process.env, "CRON_SECRET")
    try {
      const app = createApp()
      const res = await app.request("/api/ops/outbox/drain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 5 }),
      })
      expect(res.status).toBe(503)
    } finally {
      if (prevOutbox !== undefined) process.env.OUTBOX_DRAIN_SECRET = prevOutbox
      if (prevCron !== undefined) process.env.CRON_SECRET = prevCron
    }
  })

  test("POST /api/ops/outbox/drain rejects invalid secret with 401", async () => {
    const prev = process.env.OUTBOX_DRAIN_SECRET
    process.env.OUTBOX_DRAIN_SECRET = "expected-outbox-secret"
    try {
      const app = createApp()
      const res = await app.request("/api/ops/outbox/drain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-outbox-secret": "wrong-secret",
        },
        body: JSON.stringify({ limit: 5 }),
      })
      expect(res.status).toBe(401)
    } finally {
      if (prev === undefined)
        Reflect.deleteProperty(process.env, "OUTBOX_DRAIN_SECRET")
      else process.env.OUTBOX_DRAIN_SECRET = prev
    }
  })

  test("POST /api/ops/outbox/drain accepts a valid bearer with a stale custom header", async () => {
    const prev = process.env.OUTBOX_DRAIN_SECRET
    const originalFetch = globalThis.fetch
    process.env.OUTBOX_DRAIN_SECRET = "expected-outbox-secret"
    try {
      globalThis.fetch = Object.assign(
        (input: string | URL | Request) => {
          const url = input instanceof Request ? input.url : String(input)
          expect(new URL(url).pathname).toBe(
            "/rest/v1/rpc/claim_payment_outbox",
          )
          return Promise.resolve(Response.json([]))
        },
        { preconnect: originalFetch.preconnect },
      )
      const res = await createApp().request("/api/ops/outbox/drain", {
        method: "POST",
        headers: {
          "x-outbox-secret": "stale-secret",
          authorization: "Bearer expected-outbox-secret",
        },
      })
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ claimed: 0, sent: 0, failed: 0 })
    } finally {
      globalThis.fetch = originalFetch
      if (prev === undefined)
        Reflect.deleteProperty(process.env, "OUTBOX_DRAIN_SECRET")
      else process.env.OUTBOX_DRAIN_SECRET = prev
    }
  })
})
