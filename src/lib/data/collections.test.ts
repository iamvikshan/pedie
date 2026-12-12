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
  const p = Promise.resolve(result)
  return Object.assign(p, {
    select: mock(() => p),
    eq: mock(() => p),
    order: mock(() => p),
    maybeSingle: mock(() => Promise.resolve(result)),
  }) as unknown as Record<string, unknown>
}

// A row of vw_storefront_collections, NOT of the collections table. The view
// omits auto_rules and show_timer and publishes a derived has_timer, so the two
// shapes are not interchangeable — parsing view rows against the table schema
// silently strips the derived has_timer column.
const COLLECTION = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "hot-deals",
  title: "Hot Deals",
  description: "Flash-sale picks",
  type: "manual",
  placement: "homepage",
  display_order: 0,
  max_items: 12,
  starts_at: null,
  ends_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  has_timer: true,
  badge_kind: "sale",
  badge_text: "flash sale",
  promo_kind: null,
  promo: null,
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
    expect(rows[0]?.has_timer).toBe(true)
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
    expect(result?.has_timer).toBe(true)
  })

  test("returns null when the collection is missing", async () => {
    mockFrom.mockReturnValue(builder({ data: null, error: null }))
    expect(await getStorefrontCollectionBySlug("missing")).toBeNull()
  })
})
