import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"

// ── Mocks ──────────────────────────────────────────────────────────────────
const mockRpc = mock(
  (_fn?: string, _args?: unknown): Promise<{ data: unknown; error: unknown }> =>
    Promise.resolve({ data: null, error: null }),
)

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() =>
      Promise.resolve({ from: mock(() => ({})), rpc: mockRpc }),
    ),
  }))
})

const { getOrCreateActiveOrder } = await import("@data/orders")

const ORDER_ID = "019fb7ce-7621-761a-8614-0142bc56607e"

/**
 * `get_or_create_bag` is declared `RETURNS TABLE(order_id, status, is_new)`, so
 * PostgREST hands supabase-js an ARRAY of rows — never a bare object. Parsing
 * the array against the row (element) schema silently failed for every caller,
 * so this returned null unconditionally and `/checkout` redirected home for any
 * shopper without an explicit `?orderId=`. Nothing static caught it: `tsc` was
 * clean and the failure surfaced only as a redirect.
 */
describe("getOrCreateActiveOrder", () => {
  beforeEach(() => {
    mockRpc.mockReset()
  })

  test("unwraps the RETURNS TABLE array into a single bag row", async () => {
    mockRpc.mockResolvedValue({
      data: [{ order_id: ORDER_ID, status: "bag", is_new: true }],
      error: null,
    })

    const result = await getOrCreateActiveOrder(undefined, "a-session-id")

    expect(result).not.toBeNull()
    expect(result?.order_id).toBe(ORDER_ID)
    expect(result?.status).toBe("bag")
    expect(result?.is_new).toBe(true)
  })

  test("returns null when the RPC yields no rows", async () => {
    mockRpc.mockResolvedValue({ data: [], error: null })
    expect(await getOrCreateActiveOrder(undefined, "a-session-id")).toBeNull()
  })

  test("returns null on an rpc error", async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { code: "42702", message: "column reference is ambiguous" },
    })
    expect(await getOrCreateActiveOrder(undefined, "a-session-id")).toBeNull()
  })

  test("short-circuits without an owner rather than calling the RPC", async () => {
    expect(await getOrCreateActiveOrder(undefined, undefined)).toBeNull()
    expect(mockRpc).not.toHaveBeenCalled()
  })

  test("passes the caller identity through to the RPC", async () => {
    mockRpc.mockResolvedValue({
      data: [{ order_id: ORDER_ID, status: "bag", is_new: false }],
      error: null,
    })

    await getOrCreateActiveOrder("a-user-id", undefined)

    expect(mockRpc).toHaveBeenCalledWith("get_or_create_bag", {
      p_user_id: "a-user-id",
    })
  })
})
