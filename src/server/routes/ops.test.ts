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
})
