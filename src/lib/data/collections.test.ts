import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"

// ── Mocks ──────────────────────────────────────────────────────────────────
const mockFrom = mock((_table?: string): Record<string, unknown> => ({}))

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() => Promise.resolve({ from: mockFrom })),
  }))
})

const { getStorefrontCollections, getStorefrontCollectionBySlug } =
  await import("@data/collections")

function builder(result: {
  data: unknown
  error: unknown
}): Record<string, unknown> {
  const b: Record<string, unknown> = {}
  for (const m of ["select", "eq", "order"]) {
    b[m] = mock(() => b)
  }
  b.maybeSingle = mock(() => Promise.resolve(result))
  b.then = (onFulfilled: (v: unknown) => unknown) => onFulfilled(result)
  return b
}

const COLLECTION = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "hot-deals",
  title: "Hot Deals",
  description: "Flash-sale picks",
  type: "flash_sale",
  placement: "homepage",
  display_order: 0,
  max_items: 12,
  starts_at: null,
  ends_at: null,
  show_timer: true,
  badge_text: null,
  auto_rules: { has_discount: true },
  is_active: true,
  created_at: "2026-01-01T00:00:00+00:00",
  updated_at: "2026-01-01T00:00:00+00:00",
}

describe("getStorefrontCollections", () => {
  beforeEach(() => {
    mockFrom.mockReset()
  })

  test("returns the collection rows", async () => {
    mockFrom.mockReturnValue(builder({ data: [COLLECTION], error: null }))
    const rows = await getStorefrontCollections()
    expect(rows).toHaveLength(1)
    expect(rows[0]?.slug).toBe("hot-deals")
  })

  test("returns [] on a query error", async () => {
    mockFrom.mockReturnValue(
      builder({ data: null, error: { code: "PGRST", message: "fail" } }),
    )
    expect(await getStorefrontCollections()).toEqual([])
  })
})

describe("getStorefrontCollectionBySlug", () => {
  beforeEach(() => {
    mockFrom.mockReset()
  })

  test("returns the collection when found", async () => {
    mockFrom.mockReturnValue(builder({ data: COLLECTION, error: null }))
    const result = await getStorefrontCollectionBySlug("hot-deals")
    expect(result?.slug).toBe("hot-deals")
  })

  test("returns null when the collection is missing", async () => {
    mockFrom.mockReturnValue(builder({ data: null, error: null }))
    expect(await getStorefrontCollectionBySlug("missing")).toBeNull()
  })
})
