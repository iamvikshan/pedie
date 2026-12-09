import { beforeAll, describe, expect, mock, test } from "bun:test"
import type { PublicVwOfferCardsRow } from "@schemas/supazod"
import { getAllStorefrontProductSlugs, getStorefrontProducts } from "./offers"

describe("sitemap product projection", () => {
  test("accepts the selected slug without requiring product_id", async () => {
    const select = mock(() =>
      Promise.resolve({
        data: [{ product_slug: "phone" }, { product_slug: null }],
        error: null,
      }),
    )
    const client = { from: mock(() => ({ select })) }
    const result = await getAllStorefrontProductSlugs(client)
    expect(result).toEqual([{ product_slug: "phone" }])
    expect(select).toHaveBeenCalledWith("product_slug")
  })
})

const card: PublicVwOfferCardsRow = {
  availability_label: "1 in stock",
  badge_kind: null,
  badge_label: null,
  brand_name: null,
  brand_slug: null,
  can_purchase: true,
  category_name: null,
  category_slug: null,
  color: null,
  condition_grade: null,
  discount_pct: null,
  image_url: null,
  is_representative: true,
  list_price: null,
  market_saving_pct: null,
  msrp: null,
  offer_count: 1,
  offer_created_at: null,
  offer_id: "00000000-0000-4000-8000-000000000001",
  offer_type: "standard",
  price_max: null,
  price_min: null,
  product_id: "00000000-0000-4000-8000-000000000002",
  product_name: "Phone",
  product_slug: "phone",
  quantity: 1,
  sale_price: 100,
  sku: null,
  source: null,
  source_url: null,
  storage: null,
}

const facets = {
  conditions: {},
  brands: {},
  categories: {},
  storages: {},
  colors: {},
  attributes: {},
  discount_status: {},
  price_range: { min: 0, max: 0 },
  total: 125,
}

describe("getStorefrontProducts pagination", () => {
  const rpc = mock((_name: string, _args: object) =>
    Promise.resolve({
      data: [card] as object | null,
      error: null as object | null,
    }),
  )

  beforeAll(async () => {
    await mock.module("@lib/supabase/server", () => ({
      createClient: () => Promise.resolve({ rpc }),
    }))
  })

  test.each([
    { limit: 150, p_limit: 100, p_offset: 200 },
    { limit: 0, p_limit: 2, p_offset: 2 },
  ])(
    "clamps the RPC limit and offset for $limit rows",
    async ({ limit, p_limit, p_offset }) => {
      rpc.mockReset()
      rpc.mockImplementation(name =>
        Promise.resolve({
          data: name === "get_filtered_products" ? [card] : facets,
          error: null,
        }),
      )

      expect(await getStorefrontProducts({ page: 3, limit })).toEqual({
        data: [card],
        count: 125,
      })
      expect(rpc).toHaveBeenCalledWith("get_filtered_products", {
        p_limit,
        p_offset,
      })
    },
  )

  test.each([
    { data: null, error: { code: "TEST", message: "Facet RPC unavailable" } },
    { data: { ...facets, total: -1 }, error: null },
  ])(
    "falls back to the current page's end when the facet total is unavailable",
    async facetResponse => {
      rpc.mockReset()
      rpc.mockImplementation(name =>
        Promise.resolve(
          name === "get_filtered_products"
            ? { data: [card], error: null }
            : facetResponse,
        ),
      )

      expect(await getStorefrontProducts({ page: 3, limit: 2 })).toEqual({
        data: [card],
        count: 5,
      })
      // Exact full last page (1 row for limit=1) must not advertise a phantom page 2.
      expect(await getStorefrontProducts({ page: 1, limit: 1 })).toEqual({
        data: [card],
        count: 1,
      })
      // Returning limit + 1 rows proves another page exists while slicing data to limit.
      rpc.mockImplementationOnce(name =>
        Promise.resolve(
          name === "get_filtered_products"
            ? { data: [card, card], error: null }
            : facetResponse,
        ),
      )
      expect(await getStorefrontProducts({ page: 1, limit: 1 })).toEqual({
        data: [card],
        count: 2,
      })

      rpc.mockClear()
      expect(await getStorefrontProducts({ limit: 8 })).toEqual({
        data: [card],
        count: 1,
      })
      expect(rpc).toHaveBeenCalledTimes(1)
      expect(rpc).toHaveBeenCalledWith("get_filtered_products", {
        p_limit: 8,
        p_offset: 0,
      })
    },
  )

  test("returns count 0 on an empty page when the facet total is unavailable", async () => {
    rpc.mockReset()
    rpc.mockImplementation(name =>
      Promise.resolve(
        name === "get_filtered_products"
          ? { data: [], error: null }
          : {
              data: null,
              error: { code: "TEST", message: "Facet RPC unavailable" },
            },
      ),
    )

    expect(await getStorefrontProducts({ page: 5, limit: 25 })).toEqual({
      data: [],
      count: 0,
    })
  })

  test("probes next page at the 100-row cap when facet total is missing or invalid", async () => {
    const fullPage = Array.from({ length: 100 }, () => card)

    // 1. Valid one-row probe with invalid non-null facet payload ({ total: -1 }) -> count 101
    rpc.mockReset()
    rpc
      .mockResolvedValueOnce({ data: fullPage, error: null })
      .mockResolvedValueOnce({ data: { total: -1 }, error: null })
      .mockResolvedValueOnce({ data: [card], error: null })
    expect(await getStorefrontProducts({ page: 1, limit: 100 })).toEqual({
      data: fullPage,
      count: 101,
    })
    expect(rpc).toHaveBeenLastCalledWith("get_filtered_products", {
      p_limit: 1,
      p_offset: 100,
    })

    // 2. Valid empty probe when facet RPC fails -> count 100
    rpc.mockReset()
    rpc
      .mockResolvedValueOnce({ data: fullPage, error: null })
      .mockResolvedValueOnce({
        data: null,
        error: { code: "TEST", message: "Facet RPC unavailable" },
      })
      .mockResolvedValueOnce({ data: [], error: null })
    expect(await getStorefrontProducts({ page: 1, limit: 100 })).toEqual({
      data: fullPage,
      count: 100,
    })

    // 3. Failed probe -> conservative lower bound 100
    rpc.mockReset()
    rpc
      .mockResolvedValueOnce({ data: fullPage, error: null })
      .mockResolvedValueOnce({
        data: null,
        error: { code: "TEST", message: "Facet RPC unavailable" },
      })
      .mockResolvedValueOnce({
        data: null,
        error: { code: "TEST", message: "Probe RPC unavailable" },
      })
    expect(await getStorefrontProducts({ page: 1, limit: 100 })).toEqual({
      data: fullPage,
      count: 100,
    })
  })
})
