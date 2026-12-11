import { describe, expect, test } from "bun:test"
import {
  BadRequestError,
  ConflictError,
  Effect,
  ForbiddenError,
  GatewayError,
  NotFoundError,
  RateLimitError,
  RateLimiterService,
  ServiceUnavailableError,
  SupabaseQueryError,
  SupabaseRPCError,
  UnauthorizedError,
  ValidationError,
} from "@lib/effect"
import { createApp } from "./app"
import { RateLimiterServiceLive, runEffectOrThrow } from "./effectHttp"

describe("runEffectOrThrow", () => {
  test("runs programs without an admin client when the secret is absent", async () => {
    const secret = process.env.SUPABASE_SECRET_KEY
    // INTENTIONAL: Absence matters: assigning undefined can create the string "undefined".
    // oxlint-disable-next-line e18e/no-delete-property
    delete process.env.SUPABASE_SECRET_KEY
    try {
      expect(await runEffectOrThrow(Effect.succeed("ok"))).toBe("ok")
    } finally {
      if (secret !== undefined) process.env.SUPABASE_SECRET_KEY = secret
    }
  })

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
        err: new ValidationError({
          schema: "order",
          message: "invalid field",
          input: { secret: "raw-db-row" },
        }),
        status: 500,
        expectedBody: { error: "Internal server error" },
      },
      {
        err: new SupabaseQueryError({
          table: "orders",
          code: "500",
          message: "internal detail",
        }),
        status: 500,
      },
      {
        err: new SupabaseRPCError({
          rpc: "checkout_bag",
          code: "500",
          message: "rpc detail",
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
      if (item.expectedBody) {
        expect(await res.json()).toEqual(item.expectedBody)
      }
    }
  })

  test("RateLimiterServiceLive maps infrastructure failures to ServiceUnavailableError (503)", async () => {
    const prevUrl = process.env.UPSTASH_REDIS_REST_URL
    const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN
    process.env.UPSTASH_REDIS_REST_URL = "http://127.0.0.1:1"
    process.env.UPSTASH_REDIS_REST_TOKEN = "bad-token"
    try {
      const err = await Effect.runPromise(
        Effect.flip(
          RateLimiterService.pipe(
            Effect.flatMap(rl => rl.limit("test-503", "key-1", 5, "1 m")),
            Effect.provide(RateLimiterServiceLive),
          ),
        ),
      )
      expect(err._tag).toBe("ServiceUnavailableError")
    } finally {
      if (prevUrl === undefined)
        Reflect.deleteProperty(process.env, "UPSTASH_REDIS_REST_URL")
      else process.env.UPSTASH_REDIS_REST_URL = prevUrl
      if (prevToken === undefined)
        Reflect.deleteProperty(process.env, "UPSTASH_REDIS_REST_TOKEN")
      else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken
    }
  })
})
