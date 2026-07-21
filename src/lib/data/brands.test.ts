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

const { getBrands, getTopHeaderBrands } = await import("@data/brands")

function builder(result: {
  data: unknown
  error: unknown
}): Record<string, unknown> {
  const b: Record<string, unknown> = {}
  for (const m of ["select", "eq", "order"]) {
    b[m] = mock(() => b)
  }
  b.then = (onFulfilled: (v: unknown) => unknown) => onFulfilled(result)
  return b
}

const BRAND = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Apple",
  slug: "apple",
  logo: "https://stuff.pedie.tech/brands/apple.webp",
  website: "https://apple.com",
  is_active: true,
  sort_order: 0,
  created_at: "2026-01-01T00:00:00+00:00",
  updated_at: "2026-01-01T00:00:00+00:00",
}

describe("getBrands", () => {
  beforeEach(() => {
    mockFrom.mockReset()
  })

  test("returns parsed brand rows", async () => {
    mockFrom.mockReturnValue(builder({ data: [BRAND], error: null }))
    const result = await getBrands()
    expect(result).toHaveLength(1)
    expect(result[0]?.slug).toBe("apple")
  })

  test("returns [] on a query error", async () => {
    mockFrom.mockReturnValue(
      builder({ data: null, error: { code: "PGRST", message: "fail" } }),
    )
    expect(await getBrands()).toEqual([])
  })
})

describe("getTopHeaderBrands", () => {
  beforeEach(() => {
    mockRpc.mockReset()
  })

  test("returns brands with the resolved logo", async () => {
    mockRpc.mockResolvedValue({ data: [BRAND], error: null })
    const result = await getTopHeaderBrands(6)
    expect(result).toHaveLength(1)
    expect(result[0]?.logo).toBe(BRAND.logo)
  })

  test("returns [] on an rpc error", async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { code: "PGRST", message: "fail" },
    })
    expect(await getTopHeaderBrands(6)).toEqual([])
  })
})
