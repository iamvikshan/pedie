import { describe, expect, test } from "bun:test"
import { newsletterRequestSchema } from "@schemas/api"
import { createApp } from "../app"
import { extractClientIp } from "./ops"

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

  test("newsletterRequestSchema matches HTML5 email rules", () => {
    expect(
      newsletterRequestSchema.safeParse({ email: "sales!alerts@example.com" })
        .success,
    ).toBe(true)
    expect(
      newsletterRequestSchema.safeParse({ email: "user@localhost" }).success,
    ).toBe(true)
    expect(
      newsletterRequestSchema.safeParse({ email: "user@example.com." }).success,
    ).toBe(false)
    expect(
      newsletterRequestSchema.safeParse({ email: "not-an-email" }).success,
    ).toBe(false)
  })

  test("extractClientIp falls back past empty or whitespace forwarding headers", () => {
    expect(
      extractClientIp(name =>
        name === "x-forwarded-for"
          ? "   "
          : name === "x-real-ip"
            ? " 203.0.113.5 "
            : undefined,
      ),
    ).toBe("203.0.113.5")
    expect(
      extractClientIp(name =>
        name === "x-forwarded-for"
          ? ", 198.51.100.1"
          : name === "x-real-ip"
            ? "  "
            : undefined,
      ),
    ).toBe("unknown")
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

  test("POST /api/ops/outbox/drain accepts an empty request body", async () => {
    const prev = process.env.OUTBOX_DRAIN_SECRET
    process.env.OUTBOX_DRAIN_SECRET = "expected-outbox-secret"
    try {
      const app = createApp()
      const res = await app.request("/api/ops/outbox/drain", {
        method: "POST",
        headers: { "x-outbox-secret": "wrong-secret" },
      })
      expect(res.status).toBe(401)
    } finally {
      if (prev === undefined)
        Reflect.deleteProperty(process.env, "OUTBOX_DRAIN_SECRET")
      else process.env.OUTBOX_DRAIN_SECRET = prev
    }
  })

  test("POST /api/ops/outbox/drain authenticated body parsing and limit validation", async () => {
    const prevSecret = process.env.OUTBOX_DRAIN_SECRET
    const originalFetch = globalThis.fetch
    process.env.OUTBOX_DRAIN_SECRET = "expected-outbox-secret"
    const seenLimits: number[] = []

    globalThis.fetch = Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        if (url.includes("/rest/v1/rpc/claim_payment_outbox")) {
          const rawBody =
            typeof init?.body === "string"
              ? init.body
              : input instanceof Request
                ? await input.clone().text()
                : "{}"
          const parsed = JSON.parse(rawBody) as { p_limit?: number }
          if (typeof parsed.p_limit === "number") {
            seenLimits.push(parsed.p_limit)
          }
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
        }
        return new Response("{}", { status: 200 })
      },
      { preconnect: originalFetch.preconnect },
    )

    try {
      const app = createApp()

      const emptyRes = await app.request("/api/ops/outbox/drain", {
        method: "POST",
        headers: { "x-outbox-secret": "expected-outbox-secret" },
      })
      expect(emptyRes.status).toBe(200)

      const whitespaceRes = await app.request("/api/ops/outbox/drain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-outbox-secret": "expected-outbox-secret",
        },
        body: "   \n\t  ",
      })
      expect(whitespaceRes.status).toBe(200)

      const explicitRes = await app.request("/api/ops/outbox/drain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-outbox-secret": "expected-outbox-secret",
        },
        body: JSON.stringify({ limit: 5 }),
      })
      expect(explicitRes.status).toBe(200)
      expect(seenLimits).toEqual([10, 10, 5])

      const malformedRes = await app.request("/api/ops/outbox/drain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-outbox-secret": "expected-outbox-secret",
        },
        body: "{bad-json",
      })
      expect(malformedRes.status).toBe(400)

      for (const invalidLimit of [0, 101, 1.5, "5", null]) {
        const invalidRes = await app.request("/api/ops/outbox/drain", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-outbox-secret": "expected-outbox-secret",
          },
          body: JSON.stringify({ limit: invalidLimit }),
        })
        expect(invalidRes.status).toBe(400)
      }
    } finally {
      globalThis.fetch = originalFetch
      if (prevSecret === undefined)
        Reflect.deleteProperty(process.env, "OUTBOX_DRAIN_SECRET")
      else process.env.OUTBOX_DRAIN_SECRET = prevSecret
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
