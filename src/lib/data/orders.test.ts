import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test"

// ── Mocks ──────────────────────────────────────────────────────────────────
const mockRpc = mock(
  (_fn?: string, _args?: unknown): Promise<{ data: unknown; error: unknown }> =>
    Promise.resolve({ data: null, error: null }),
)

/** Rows the three bag queries resolve to, keyed by relation. */
const tableData: Record<string, unknown> = {}
const tableErrors: Record<string, unknown> = {}
const recordedQueries: Array<{
  relation: string
  calls: Array<{ method: string; args: unknown[] }>
}> = []

/** A thenable query builder: every chained filter returns itself. */
function builderFor(relation: string) {
  const calls: Array<{ method: string; args: unknown[] }> = []
  recordedQueries.push({ relation, calls })
  const builder: Record<string, unknown> = {}
  for (const m of [
    "select",
    "eq",
    "in",
    "is",
    "or",
    "order",
    "not",
    "maybeSingle",
    "limit",
  ]) {
    builder[m] = mock((...args: unknown[]) => {
      calls.push({ method: m, args })
      return builder
    })
  }
  // INTENTIONAL: supabase-js query builders are awaited directly, so the
  // double must be thenable for `queryEffect` to resolve it at all.
  // oxlint-disable-next-line unicorn/no-thenable
  builder.then = (resolve: (v: unknown) => unknown) => {
    const rawErr = tableErrors[relation]
    const error =
      typeof rawErr === "function"
        ? (
            rawErr as (q: Array<{ method: string; args: unknown[] }>) => unknown
          )(calls)
        : (rawErr ?? null)
    const raw = tableData[relation]
    const data = error
      ? null
      : typeof raw === "function"
        ? (raw as (q: Array<{ method: string; args: unknown[] }>) => unknown)(
            calls,
          )
        : (raw ?? null)
    return resolve({ data, error })
  }
  return builder
}

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() =>
      Promise.resolve({
        from: mock((relation: string) => builderFor(relation)),
        rpc: mockRpc,
      }),
    ),
  }))
})

const {
  getActiveOrder,
  getOrderById,
  getOrderByPaymentRef,
  getOrCreateActiveOrder,
} = await import("@data/orders")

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

/**
 * The sibling groups are an ENHANCEMENT to a bag, and a bag that cannot be read
 * is a shopper bounced out of checkout by `getActiveOrder`'s null.
 *
 * Two ways this fails without the guard, both found in review rather than by
 * reasoning. `checkout/page.tsx` called `getActiveOrder` with no session, so a
 * guest bag matched neither ownership clause and the RPC raised. And the RPC
 * accepted only `status = 'bag'` while the drawer loads `payment_due` too, so
 * every order at that stage raised. Sharing an `Effect.all` with the lines and
 * totals turned either into a failed load, which `orElseSucceed` then quietly
 * converted into a redirect home.
 */
describe("getActiveOrder", () => {
  const ORDER = {
    id: ORDER_ID,
    status: "bag",
    currency: "KES",
    subtotal_amount: 100,
    discount_amount: 0,
    shipping_amount: 0,
    amount_due_now: 100,
    total_amount: 100,
    balance_due: 0,
    bag_type: "standard",
    created_at: "2026-08-01T00:00:00Z",
    updated_at: "2026-08-01T00:00:00Z",
    user_id: null,
    sid: "a-session-id",
    order_number: null,
    contact_email: null,
    contact_phone: null,
    billing_address: null,
    shipping_address: null,
    discount_id: null,
    discount_code: null,
    settled_attempt_id: null,
    expires_at: null,
    stock_restored_at: null,
    discount_restored_at: null,
    kes_usd_rate: 130,
    gateway_currency: "USD",
    gateway_amount: null,
  }

  beforeEach(() => {
    mockRpc.mockReset()
    recordedQueries.length = 0
    for (const key of Object.keys(tableErrors)) delete tableErrors[key]
    tableData.payment_attempts = null
    tableData.orders = ORDER
    tableData.vw_storefront_bag_items = []
    tableData.vw_bag_totals = {
      amount_due_now: 100,
      bag_type: "standard",
      balance_due: 0,
      discount_total: 0,
      gateway_amount: null,
      gateway_currency: "USD",
      kes_usd_rate: 130,
      order_id: ORDER_ID,
      shipping_cost: 0,
      sid: "a-session-id",
      subtotal: 100,
      total: 100,
      user_id: null,
    }
  })

  test("reads a settled order by settled_attempt_id and an unsettled order by newest attempt", async () => {
    const settledAttemptId = "019fb7ce-7621-761a-8614-0142bc56607f"
    tableData.vw_order_items = []
    tableData.payment_attempts = (
      calls: Array<{ method: string; args: unknown[] }>,
    ) => {
      const idFilter = calls.find(c => c.method === "eq" && c.args[0] === "id")
      if (idFilter?.args[1] === settledAttemptId) {
        return {
          method: "mpesa",
          gateway_tx_id: "ws_CO_SETTLED",
          collected_amount: 100,
          currency: "KES",
        }
      }
      return {
        method: "paypal",
        gateway_tx_id: "PP_NEWEST",
        collected_amount: 100,
        currency: "KES",
      }
    }

    tableData.orders = {
      ...ORDER,
      status: "processing",
      settled_attempt_id: settledAttemptId,
    }
    const settledOrder = await getOrderById(ORDER_ID)
    expect(settledOrder?.gateway_transaction_id).toBe("ws_CO_SETTLED")
    const settledAttemptQuery = recordedQueries
      .filter(q => q.relation === "payment_attempts")
      .at(-1)
    expect(settledAttemptQuery?.calls).toContainEqual({
      method: "eq",
      args: ["id", settledAttemptId],
    })

    recordedQueries.length = 0
    tableData.orders = {
      ...ORDER,
      status: "payment_due",
      settled_attempt_id: null,
    }
    const unpaidOrder = await getOrderById(ORDER_ID)
    expect(unpaidOrder?.gateway_transaction_id).toBe("PP_NEWEST")
    const unpaidAttemptQuery = recordedQueries
      .filter(q => q.relation === "payment_attempts")
      .at(-1)
    expect(unpaidAttemptQuery?.calls).toContainEqual({
      method: "eq",
      args: ["order_id", ORDER_ID],
    })
    expect(unpaidAttemptQuery?.calls).toContainEqual({
      method: "order",
      args: ["seq", { ascending: false }],
    })
    expect(unpaidAttemptQuery?.calls).toContainEqual({
      method: "limit",
      args: [1],
    })
  })

  test("a bag still loads when its sibling groups cannot be read", async () => {
    mockRpc.mockRejectedValue(new Error("Bag not found or access denied"))

    const result = await getActiveOrder(ORDER_ID)

    expect(result).not.toBeNull()
    expect(result?.order.id).toBe(ORDER_ID)
    expect(result?.siblings).toEqual({})
  })

  /**
   * The RPC succeeding with a payload the schema rejects is a SEPARATE escape
   * route from the RPC raising, and it runs in the try shared with the order,
   * items and totals. A throw there fails the whole load and the bag is
   * dropped — the same outcome the fallback exists to prevent, reached the
   * other way. Isolating the call covered one; this covers the other.
   */
  test("a bag still loads when its sibling groups do not match the schema", async () => {
    mockRpc.mockResolvedValue({
      data: { "a-product-id": [{ nonsense: true }] },
      error: null,
    })

    const result = await getActiveOrder(ORDER_ID, "a-session-id")

    expect(result).not.toBeNull()
    expect(result?.order.id).toBe(ORDER_ID)
    expect(result?.siblings).toEqual({})
  })

  test("the session reaches the siblings RPC when the caller has one", async () => {
    mockRpc.mockResolvedValue({ data: {}, error: null })

    await getActiveOrder(ORDER_ID, "a-session-id")

    expect(mockRpc).toHaveBeenCalledWith("get_bag_siblings", {
      p_order_id: ORDER_ID,
      p_session_id: "a-session-id",
    })
  })

  test("Brk61 & BHaEz: marks paymentSummaryStatus unavailable on payment_attempts error without dropping the order", async () => {
    tableData.orders = { ...ORDER, status: "payment_due" }
    tableErrors.payment_attempts = { code: "08006", message: "db timeout" }

    const result = await getActiveOrder(ORDER_ID, "a-session-id")

    expect(result).not.toBeNull()
    expect(result?.order.id).toBe(ORDER_ID)
    expect(result?.latestAttempt).toBeNull()
    expect(result?.paymentSummaryUnavailable).toBe(true)
  })

  test("Brk6n & C8uHt: fetches open and failed attempts in one seq-ordered snapshot and ranks open before failed", async () => {
    tableData.orders = { ...ORDER, status: "payment_due" }
    tableData.payment_attempts = [
      {
        method: "paypal",
        status: "failed",
        gateway_tx_id: "PP_NEW_FAILED",
        updated_at: "2026-08-01T01:00:00Z",
      },
      {
        method: "mpesa",
        status: "initiated",
        gateway_tx_id: null,
        updated_at: "2026-08-01T00:00:00Z",
      },
    ]

    const result = await getActiveOrder(ORDER_ID, "a-session-id")

    expect(result?.paymentSummaryUnavailable).toBe(false)
    expect(result?.latestAttempt?.status).toBe("initiated")
    expect(result?.latestAttempt?.method).toBe("mpesa")
    const attemptQueries = recordedQueries.filter(
      q => q.relation === "payment_attempts",
    )
    expect(attemptQueries).toHaveLength(1)
    expect(attemptQueries[0]?.calls).toContainEqual({
      method: "in",
      args: ["status", ["initiated", "pending_gateway", "failed"]],
    })
    expect(attemptQueries[0]?.calls).toContainEqual({
      method: "is",
      args: ["refund_required_at", null],
    })
    expect(attemptQueries[0]?.calls).toContainEqual({
      method: "order",
      args: ["status", { ascending: true }],
    })
    expect(attemptQueries[0]?.calls).toContainEqual({
      method: "order",
      args: ["created_at", { ascending: false }],
    })
    expect(attemptQueries[0]?.calls).toContainEqual({
      method: "order",
      args: ["seq", { ascending: false }],
    })
  })

  test("C8uHt: prioritizes open attempt ahead of >20 newer failed attempts via status ordering before limit(20)", async () => {
    tableData.orders = { ...ORDER, status: "payment_due" }
    const failedRows = Array.from({ length: 25 }, (_, i) => ({
      seq: i + 1,
      created_at: `2026-08-01T01:${String(i).padStart(2, "0")}:00Z`,
      refund_required_at: null,
      method: "mpesa",
      status: "failed",
      gateway_tx_id: `ws_CO_FAIL_${i}`,
      updated_at: `2026-08-01T01:${String(i).padStart(2, "0")}:00Z`,
    }))
    const openRow = {
      seq: 0,
      created_at: "2026-08-01T00:00:00Z",
      refund_required_at: null,
      method: "mpesa",
      status: "initiated",
      gateway_tx_id: null,
      updated_at: "2026-08-01T00:00:00Z",
    }
    const allRows = [...failedRows, openRow]
    const statusRank = (s: string) =>
      s === "initiated" ? 0 : s === "pending_gateway" ? 1 : 2
    tableData.payment_attempts = (
      calls: Array<{ method: string; args: unknown[] }>,
    ) => {
      const hasStatusAsc = calls.some(
        c =>
          c.method === "order" &&
          c.args[0] === "status" &&
          (c.args[1] as { ascending?: boolean }).ascending === true,
      )
      const sorted = [...allRows].sort((a, b) => {
        if (hasStatusAsc) {
          const rankDiff = statusRank(a.status) - statusRank(b.status)
          if (rankDiff !== 0) return rankDiff
        }
        return b.created_at.localeCompare(a.created_at)
      })
      const limitCall = calls.find(c => c.method === "limit")
      const limit =
        typeof limitCall?.args[0] === "number"
          ? limitCall.args[0]
          : sorted.length
      return sorted.slice(0, limit)
    }

    const result = await getActiveOrder(ORDER_ID, "a-session-id")
    expect(result?.latestAttempt?.status).toBe("initiated")
  })

  test("Brk6n: excludes quarantined refund_required attempts and returns active replacement even with reversed created_at", async () => {
    tableData.orders = { ...ORDER, status: "payment_due" }
    const rows = [
      {
        seq: 1,
        created_at: "2026-08-01T02:00:00Z",
        refund_required_at: "2026-08-01T02:05:00Z",
        method: "mpesa",
        status: "succeeded",
        gateway_tx_id: "ws_CO_QUARANTINED",
        updated_at: "2026-08-01T02:05:00Z",
      },
      {
        seq: 2,
        created_at: "2026-08-01T01:00:00Z",
        refund_required_at: null,
        method: "paypal",
        status: "pending_gateway",
        gateway_tx_id: "PP_REPLACEMENT",
        updated_at: "2026-08-01T01:00:00Z",
      },
    ]
    tableData.payment_attempts = (
      calls: Array<{ method: string; args: unknown[] }>,
    ) => {
      const hasStatusFilter = calls.some(
        c =>
          c.method === "in" &&
          c.args[0] === "status" &&
          Array.isArray(c.args[1]) &&
          c.args[1].includes("pending_gateway"),
      )
      const hasRefundNullFilter = calls.some(
        c =>
          c.method === "is" &&
          c.args[0] === "refund_required_at" &&
          c.args[1] === null,
      )
      return rows.filter(
        r =>
          (!hasStatusFilter ||
            ["initiated", "pending_gateway", "failed"].includes(r.status)) &&
          (!hasRefundNullFilter || r.refund_required_at === null),
      )
    }

    const result = await getActiveOrder(ORDER_ID, "a-session-id")

    expect(result?.latestAttempt?.method).toBe("paypal")
    expect(result?.latestAttempt?.gateway_tx_id).toBe("PP_REPLACEMENT")
    expect(result?.latestAttempt?.status).toBe("pending_gateway")
  })

  test("Brk61: getOrderById falls back on payment_attempts lookup or validation errors without dropping the order", async () => {
    tableData.orders = {
      ...ORDER,
      status: "paid_refund_required",
      settled_attempt_id: null,
    }
    tableData.vw_order_items = []
    tableErrors.payment_attempts = { code: "08006", message: "db timeout" }

    const onErrorResult = await getOrderById(ORDER_ID)
    expect(onErrorResult).not.toBeNull()
    expect(onErrorResult?.id).toBe(ORDER_ID)
    expect(onErrorResult?.payment_method).toBeNull()
    expect(onErrorResult?.paymentSummaryUnavailable).toBe(true)

    tableErrors.payment_attempts = undefined
    tableData.payment_attempts = {
      method: "invalid-gateway",
      gateway_tx_id: 123,
    }
    const onInvalidResult = await getOrderById(ORDER_ID)
    expect(onInvalidResult).not.toBeNull()
    expect(onInvalidResult?.payment_method).toBeNull()
    expect(onInvalidResult?.paymentSummaryUnavailable).toBe(true)
  })

  test("Brk6w: builds ActiveOrderTotals fallback from order columns for paid_refund_required when vw_bag_totals has no row", async () => {
    tableData.orders = {
      ...ORDER,
      status: "paid_refund_required",
      subtotal_amount: 4500,
      discount_amount: 500,
      shipping_amount: 200,
      amount_due_now: 4200,
      total_amount: 4200,
      balance_due: 0,
      gateway_amount: 32.31,
    }
    tableData.vw_bag_totals = null

    const result = await getActiveOrder(ORDER_ID, "a-session-id")

    expect(result).not.toBeNull()
    expect(result?.order.status).toBe("paid_refund_required")
    expect(result?.totals.subtotal).toBe(4500)
    expect(result?.totals.discount_total).toBe(500)
    expect(result?.totals.shipping_cost).toBe(200)
    expect(result?.totals.amount_due_now).toBe(4200)
    expect(result?.totals.total).toBe(4200)
    expect(result?.totals.gateway_amount).toBe(32.31)
  })
})

describe("getOrderByPaymentRef", () => {
  test("maps settled.receipt_number onto settled_receipt_number", async () => {
    const orderId = "019fb7ce-7621-761a-8614-0142bc56607e"
    const settledAttemptId = "019fb7ce-7621-761a-8614-0142bc56607f"
    let queriedSelect = ""
    const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(
      Object.assign(
        (input: string | URL | Request) => {
          const url = new URL(input instanceof Request ? input.url : input)
          queriedSelect = url.searchParams.get("select") ?? ""
          return Promise.resolve(
            Response.json([
              {
                method: "mpesa",
                status: "succeeded",
                gateway_tx_id: "ws_CO_123",
                refund_required_at: "2026-12-04T01:00:00Z",
                order: {
                  id: orderId,
                  user_id: null,
                  sid: "sid-1",
                  order_number: "PED-001",
                  contact_email: "buyer@example.com",
                  contact_phone: "+254712345678",
                  status: "processing",
                  bag_type: "standard",
                  currency: "KES",
                  subtotal_amount: 1000,
                  discount_amount: 0,
                  discount_code: null,
                  discount_id: null,
                  shipping_amount: 0,
                  total_amount: 1000,
                  amount_due_now: 1000,
                  balance_due: 0,
                  kes_usd_rate: null,
                  gateway_amount: null,
                  gateway_currency: null,
                  shipping_address: null,
                  billing_address: null,
                  settled_attempt_id: settledAttemptId,
                  expires_at: null,
                  stock_restored_at: null,
                  discount_restored_at: null,
                  created_at: "2026-12-04T00:00:00Z",
                  updated_at: "2026-12-04T00:00:00Z",
                  settled: {
                    gateway_tx_id: "ws_CO_123",
                    receipt_number: "UBK123456",
                  },
                },
              },
            ]),
          )
        },
        { preconnect: globalThis.fetch.preconnect },
      ),
    )
    try {
      const res = await getOrderByPaymentRef("ws_CO_123")
      expect(queriedSelect).toContain("receipt_number")
      expect(queriedSelect).toContain("refund_required_at")
      expect(res?.settled_gateway_tx_id).toBe("ws_CO_123")
      expect(res?.settled_receipt_number).toBe("UBK123456")
      expect(res?.attempt_refund_required_at).toBe("2026-12-04T01:00:00Z")
    } finally {
      fetchSpy.mockRestore()
    }
  })
})
