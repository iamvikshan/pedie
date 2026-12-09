import { describe, expect, test } from "bun:test"
import { spyOn } from "bun:test"
import {
  BadRequestError,
  Cause,
  ConflictError,
  Effect,
  NotFoundError,
  SupabaseRPCError,
} from "@lib/effect"
import { runEffectOrThrow } from "../effectHttp"
import {
  addOrderItemEffect,
  getOrderCallerKey,
  mapCheckoutBagError,
  getOrderOwnerFilter,
  ownsOrder,
  type OrderCaller,
} from "./orders"

const USER_ID = "11111111-1111-4111-8111-111111111111"
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222"
const SESSION_ID = "33333333-3333-4333-8333-333333333333"
const OTHER_SESSION_ID = "44444444-4444-4444-8444-444444444444"
const ordersSource = await Bun.file(
  `${import.meta.dir}/../../lib/data/orders.ts`,
).text()

function caller(userId: string | null, sessionId: string | null): OrderCaller {
  return { userId, sessionId }
}

describe("ownsOrder", () => {
  test("accepts an authenticated owner", () => {
    expect(
      ownsOrder(
        { user_id: USER_ID, sid: null },
        caller(USER_ID, OTHER_SESSION_ID),
      ),
    ).toBe(true)
  })

  test("accepts a guest owner", () => {
    expect(
      ownsOrder({ user_id: null, sid: SESSION_ID }, caller(null, SESSION_ID)),
    ).toBe(true)
  })

  test("accepts a sid-owned order when an authenticated session also exists", () => {
    expect(
      ownsOrder(
        { user_id: null, sid: SESSION_ID },
        caller(OTHER_USER_ID, SESSION_ID),
      ),
    ).toBe(true)
  })

  test("rejects callers whose user and sid both differ", () => {
    expect(
      ownsOrder(
        { user_id: USER_ID, sid: SESSION_ID },
        caller(OTHER_USER_ID, OTHER_SESSION_ID),
      ),
    ).toBe(false)
  })

  test("rejects an anonymous caller", () => {
    expect(
      ownsOrder({ user_id: USER_ID, sid: SESSION_ID }, caller(null, null)),
    ).toBe(false)
  })
})

describe("getOrderCallerKey", () => {
  test("prefers the authenticated user for rate limiting", () => {
    expect(getOrderCallerKey(caller(USER_ID, SESSION_ID))).toBe(USER_ID)
  })

  test("falls back to the guest session", () => {
    expect(getOrderCallerKey(caller(null, SESSION_ID))).toBe(SESSION_ID)
  })

  test("returns null without either identity", () => {
    expect(getOrderCallerKey(caller(null, null))).toBeNull()
  })
})

describe("getOrderOwnerFilter", () => {
  test("includes both user and sid when both identities exist", () => {
    expect(getOrderOwnerFilter(caller(USER_ID, SESSION_ID))).toBe(
      `user_id.eq.${USER_ID},sid.eq.${SESSION_ID}`,
    )
  })

  test("uses the one identity that exists", () => {
    expect(getOrderOwnerFilter(caller(USER_ID, null))).toBe(
      `user_id.eq.${USER_ID}`,
    )
    expect(getOrderOwnerFilter(caller(null, SESSION_ID))).toBe(
      `sid.eq.${SESSION_ID}`,
    )
  })

  test("returns null without an identity", () => {
    expect(getOrderOwnerFilter(caller(null, null))).toBeNull()
  })

  test("drives the active-bag query through a combined owner filter", () => {
    expect(ordersSource).toContain(".or(ownerFilter)")
    expect(ordersSource).not.toContain("query = userId")
  })
})

describe("addOrderItemEffect", () => {
  test("fails with BadRequestError when quantity <= 0", async () => {
    const exit = await Effect.runPromiseExit(addOrderItemEffect(USER_ID, 0))
    expect(exit._tag).toBe("Failure")
    if (exit._tag === "Failure") {
      const failure = Cause.findErrorOption(exit.cause)
      expect(failure._tag).toBe("Some")
      if (failure._tag === "Some") {
        expect(failure.value).toBeInstanceOf(BadRequestError)
      }
    }
  })
})

describe("mapCheckoutBagError", () => {
  test("maps custom checkout_bag SQLSTATE codes to domain errors", () => {
    const orderId = USER_ID
    expect(
      mapCheckoutBagError(
        new SupabaseRPCError({
          rpc: "checkout_bag",
          code: "P0404",
          message: "Order not found or access denied",
        }),
        orderId,
      ),
    ).toBeInstanceOf(NotFoundError)

    expect(
      mapCheckoutBagError(
        new SupabaseRPCError({
          rpc: "checkout_bag",
          code: "P0409",
          message: "Order is not a bag",
        }),
        orderId,
      ),
    ).toBeInstanceOf(ConflictError)

    expect(
      mapCheckoutBagError(
        new SupabaseRPCError({
          rpc: "checkout_bag",
          code: "P0400",
          message: "Cannot checkout an empty order",
        }),
        orderId,
      ),
    ).toBeInstanceOf(BadRequestError)
  })

  test("preserves unexpected RPC errors as redacted 500 SupabaseRPCError with logging", async () => {
    const rpcErr = new SupabaseRPCError({
      rpc: "checkout_bag",
      code: "42501",
      message: "permission denied for table orders",
    })
    const mapped = mapCheckoutBagError(rpcErr, USER_ID)
    expect(mapped).toBeInstanceOf(SupabaseRPCError)

    const errorSpy = spyOn(console, "error").mockImplementation(() => {})
    try {
      const caught = await runEffectOrThrow(
        Effect.fail(mapped),
        "/api/orders/submit",
      ).then(
        () => null,
        (err: unknown) => err,
      )
      expect(caught).toBeDefined()
      expect(errorSpy).toHaveBeenCalledTimes(1)
    } finally {
      errorSpy.mockRestore()
    }
  })
})
