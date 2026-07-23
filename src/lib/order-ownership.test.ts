import { describe, expect, test } from "bun:test"
import {
  getOrderCallerKey,
  ownsOrder,
  type OrderCaller,
} from "./order-ownership"

const USER_ID = "11111111-1111-4111-8111-111111111111"
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222"
const SESSION_ID = "33333333-3333-4333-8333-333333333333"
const OTHER_SESSION_ID = "44444444-4444-4444-8444-444444444444"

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
