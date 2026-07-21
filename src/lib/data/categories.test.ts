import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"

// ── Mocks ──────────────────────────────────────────────────────────────────
const mockFrom = mock((_table?: string): Record<string, unknown> => ({}))
const mockRpc = mock(
  (_fn?: string, _args?: unknown): Promise<{ data: unknown; error: unknown }> =>
    Promise.resolve({
      data: null,
      error: null,
    }),
)

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() => Promise.resolve({ from: mockFrom, rpc: mockRpc })),
  }))
})

const { getStorefrontCategories, getCategoryBySlug } =
  await import("@data/categories")

// A chainable, awaitable Supabase query-builder stub. Chain methods return the
// builder; awaiting it (or calling maybeSingle) resolves to { data, error }.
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

const CATEGORY = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Phones",
  slug: "phones",
  description: "",
  image: "https://stuff.pedie.tech/categories/phones.webp",
  parent_id: null,
  is_active: true,
  sort_order: 0,
  show_in_nav: true,
  created_at: "2026-01-01T00:00:00+00:00",
  updated_at: "2026-01-01T00:00:00+00:00",
}

describe("getStorefrontCategories", () => {
  beforeEach(() => {
    mockFrom.mockReset()
  })

  test("returns parsed rows with the resolved image", async () => {
    mockFrom.mockReturnValue(builder({ data: [CATEGORY], error: null }))
    const result = await getStorefrontCategories()
    expect(result).toHaveLength(1)
    expect(result[0]?.image).toBe(CATEGORY.image)
  })

  test("returns [] on a query error", async () => {
    mockFrom.mockReturnValue(
      builder({ data: null, error: { code: "PGRST", message: "fail" } }),
    )
    expect(await getStorefrontCategories()).toEqual([])
  })
})

describe("getCategoryBySlug", () => {
  beforeEach(() => {
    mockFrom.mockReset()
  })

  test("returns the category when found", async () => {
    mockFrom.mockReturnValue(builder({ data: CATEGORY, error: null }))
    const result = await getCategoryBySlug("phones")
    expect(result?.slug).toBe("phones")
  })

  test("returns null when the category is missing", async () => {
    mockFrom.mockReturnValue(builder({ data: null, error: null }))
    expect(await getCategoryBySlug("missing")).toBeNull()
  })
})
