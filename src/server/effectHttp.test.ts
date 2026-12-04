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
import { createApp } from "./app"
import { runEffectOrThrow } from "./effectHttp"

describe("runEffectOrThrow", () => {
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
      app.get(`/err-${idx}`, async c => {
        const data = await runEffectOrThrow(Effect.fail(item.err), c.req.path)
        return c.json(data, 200)
      })
    }

    for (const [idx, item] of cases.entries()) {
      const res = await app.request(`/api/err-${idx}`)
      expect(res.status).toBe(item.status)
    }
  })
})
