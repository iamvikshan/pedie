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
})
