import { describe, expect, test } from "bun:test"
import type { AppType } from "@/server/app"
import { generateOpenApiJson, sortKeysDeep } from "./export"

describe("sortKeysDeep", () => {
  test("sorts nested object keys while preserving array order", () => {
    const input = { z: 1, a: [{ d: 4, b: 2 }, 3] }
    expect(JSON.stringify(sortKeysDeep(input))).toBe(
      JSON.stringify({ a: [{ b: 2, d: 4 }, 3], z: 1 }),
    )
  })
})

describe("generateOpenApiJson", () => {
  test("produces deterministic OpenAPI 3.1 JSON across consecutive runs", async () => {
    const first = await generateOpenApiJson()
    const second = await generateOpenApiJson()
    expect(first).toBe(second)

    const parsed = JSON.parse(first) as ReturnType<
      AppType["getOpenAPI31Document"]
    >
    expect(parsed.openapi).toBe("3.1.0")
    expect(Object.keys(parsed.paths ?? {}).length).toBeGreaterThanOrEqual(15)
    expect(first).toContain('"exclusiveMinimum": 0')
    expect(first).not.toContain('"nullable":')
  })

  test("preserves operation-level security and OpenAPI 3.1 nullable coupon schema", async () => {
    const first = await generateOpenApiJson()
    const parsed = JSON.parse(first) as ReturnType<
      AppType["getOpenAPI31Document"]
    >

    expect(parsed.security).toBeUndefined()
    const healthGet = parsed.paths?.["/api/health"]?.get
    expect(healthGet).toBeDefined()
    expect(healthGet?.security).toBeUndefined()
    const revalidate = parsed.paths?.["/api/revalidate"]?.post
    expect(revalidate?.requestBody).toMatchObject({
      content: {
        "application/json": {
          schema: {
            anyOf: [{ required: ["path"] }, { required: ["tag"] }],
            properties: {
              path: { type: "string", minLength: 1 },
              tag: { type: "string", minLength: 1 },
              type: { enum: ["page", "layout"] },
            },
          },
        },
      },
    })
    expect(revalidate?.security).toEqual([{ revalidationSecret: [] }])
    expect(parsed.paths?.["/api/ops/outbox/drain"]?.post?.security).toEqual([
      { outboxSecret: [] },
      { outboxBearer: [] },
    ])
    const coupon = parsed.paths?.["/api/orders/{id}/coupon"]?.post
    expect(coupon?.requestBody).toMatchObject({
      content: {
        "application/json": {
          schema: {
            required: ["code"],
            properties: { code: { type: ["string", "null"] } },
          },
        },
      },
    })
  })

  test("exports payment session requirements and optional mutation Origin", async () => {
    const parsed = JSON.parse(await generateOpenApiJson()) as ReturnType<
      AppType["getOpenAPI31Document"]
    >
    const mpesaStatus = parsed.paths?.["/api/payments/mpesa/status"]?.get
    expect(mpesaStatus?.security).toEqual([{ sessionCookie: [] }])
    expect(mpesaStatus?.parameters).toMatchObject([
      { in: "query", name: "checkoutRequestId", required: true },
    ])
    for (const path of [
      "/api/payments/mpesa/stkpush",
      "/api/payments/paypal/create",
      "/api/payments/paypal/capture",
    ] as const) {
      const op = parsed.paths?.[path]?.post
      expect(op?.security).toEqual([{ sessionCookie: [] }])
      expect(op?.parameters).toMatchObject([
        {
          in: "header",
          name: "Origin",
          required: false,
          description:
            "Send an allowed Origin with session cookies. Without an Origin header, Sec-Fetch-Site or Referer evidence is accepted instead.",
        },
      ])
    }
  })

  test("exports the newsletter format, claim session and PayPal signature headers", async () => {
    const parsed = JSON.parse(await generateOpenApiJson()) as ReturnType<
      AppType["getOpenAPI31Document"]
    >
    expect(parsed.paths?.["/api/newsletter"]?.post?.requestBody).toMatchObject({
      content: {
        "application/json": {
          schema: {
            properties: {
              email: { type: "string", format: "email", maxLength: 254 },
            },
          },
        },
      },
    })
    expect(parsed.paths?.["/api/orders/claim"]?.post?.security).toEqual([
      { sessionCookie: [] },
    ])
    expect(parsed.components?.securitySchemes?.sessionCookie).toMatchObject({
      type: "apiKey",
      in: "header",
      name: "Cookie",
    })
    expect(parsed.paths?.["/api/webhooks/paypal"]?.post?.parameters).toEqual(
      [
        "paypal-auth-algo",
        "paypal-cert-url",
        "paypal-transmission-id",
        "paypal-transmission-sig",
        "paypal-transmission-time",
      ].map(name => ({
        in: "header",
        name,
        required: true,
        schema: { type: "string" },
      })),
    )
  })
})
