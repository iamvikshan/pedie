import { beforeEach, describe, expect, mock, test, beforeAll } from "bun:test"
import { readFileSync } from "fs"
import { resolve } from "path"
import type { SortOption } from "@app-types/ui/filters"

const searchSource = readFileSync(resolve("src/lib/data/search.ts"), "utf-8")

const mockListings = [
  {
    offer_id: "11111111-1111-4111-8111-111111111111",
    sku: "PD-0001",
    product_group_id: "22222222-2222-4222-8222-222222222222",
    storage: "128GB",
    color: "Black",
    condition: "excellent" as const,
    retail_price: 45000,
    checkout_price: 45000,
    is_sale: false,
    discount_pct: 0,
    featured_deal: true,
    status: "active" as const,
  },
]

let rpcHandler: (fn: string, args: unknown) => unknown = () =>
  Promise.resolve({ data: [], error: null })

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() =>
      Promise.resolve({
        rpc: mock((fn: string, args: unknown) => rpcHandler(fn, args)),
      }),
    ),
  }))
})

import { searchListings } from "./search"

describe("Search Data Functions", () => {
  describe("searchListings", () => {
    beforeEach(() => {
      rpcHandler = fn => {
        if (fn === "get_filtered_offers") {
          return Promise.resolve({ data: mockListings, error: null })
        }
        if (fn === "get_facet_counts") {
          return Promise.resolve({
            data: {
              conditions: {},
              storages: {},
              colors: {},
              brands: {},
              categories: {},
              attributes: {},
              price_range: { min: 30000, max: 60000 },
              total: 1,
            },
            error: null,
          })
        }
        return Promise.resolve({ data: null, error: null })
      }
    })

    test("returns paginated search results", async () => {
      const result = await searchListings("iPhone", {}, "newest", {
        page: 1,
        perPage: 10,
      })
      expect(result.data).toBeArray()
      expect(result.page).toBe(1)
      expect(result.perPage).toBe(10)
    })

    test("returns empty results when no products match query", async () => {
      rpcHandler = fn => {
        if (fn === "get_filtered_offers") {
          return Promise.resolve({ data: [], error: null })
        }
        return Promise.resolve({
          data: {
            conditions: {},
            storages: {},
            colors: {},
            brands: {},
            categories: {},
            attributes: {},
            price_range: { min: 0, max: 0 },
            total: 0,
          },
          error: null,
        })
      }

      const result = await searchListings("nonexistent", {}, "newest", {
        page: 1,
        perPage: 10,
      })
      expect(result.data).toEqual([])
      expect(result.total).toBe(0)
    })

    test("returns empty results on product search error", async () => {
      rpcHandler = fn => {
        if (fn === "get_filtered_offers") {
          return Promise.resolve({
            data: null,
            error: { message: "FTS error" },
          })
        }
        return Promise.resolve({
          data: {
            conditions: {},
            storages: {},
            colors: {},
            brands: {},
            categories: {},
            attributes: {},
            price_range: { min: 0, max: 0 },
            total: 0,
          },
          error: null,
        })
      }

      const result = await searchListings("broken", {}, "newest", {
        page: 1,
        perPage: 10,
      })
      expect(result.data).toEqual([])
      expect(result.total).toBe(0)
    })

    test("applies filters to search results", async () => {
      const result = await searchListings(
        "iPhone",
        {
          condition: ["excellent"],
          priceMin: 30000,
          priceMax: 60000,
        },
        "newest",
        { page: 1, perPage: 10 },
      )
      expect(result.data).toBeArray()
    })

    test("applies price-asc ordering when requested", async () => {
      const calledArgs = { p_sort: "" }
      rpcHandler = (fn, args) => {
        if (fn === "get_filtered_offers") {
          const params = args as Record<string, string>
          calledArgs.p_sort = params.p_sort ?? ""
          return Promise.resolve({ data: mockListings, error: null })
        }
        return Promise.resolve({
          data: {
            conditions: {},
            storages: {},
            colors: {},
            brands: {},
            categories: {},
            attributes: {},
            price_range: { min: 30000, max: 60000 },
            total: 1,
          },
          error: null,
        })
      }

      await searchListings("iPhone", {}, "price-asc" satisfies SortOption, {
        page: 1,
        perPage: 10,
      })

      expect(calledArgs.p_sort).toBe("price-asc")
    })

    test("uses default pagination when not provided", async () => {
      const result = await searchListings("iPhone")
      expect(result.page).toBe(1)
      expect(result.perPage).toBe(20)
    })

    test("handles listing query error", async () => {
      rpcHandler = fn => {
        if (fn === "get_filtered_offers") {
          return Promise.resolve({ data: null, error: { message: "DB error" } })
        }
        return Promise.resolve({
          data: {
            conditions: {},
            storages: {},
            colors: {},
            brands: {},
            categories: {},
            attributes: {},
            price_range: { min: 0, max: 0 },
            total: 0,
          },
          error: null,
        })
      }

      const result = await searchListings("iPhone", {}, "newest", {
        page: 1,
        perPage: 10,
      })
      expect(result.data).toEqual([])
      expect(result.total).toBe(0)
    })
  })

  describe("getSearchSuggestions", () => {
    test("returns empty array when query is empty", async () => {
      const { getSearchSuggestions } = await import("./search")
      const result = await getSearchSuggestions("")
      expect(result).toEqual([])
    })

    test("fetches search suggestions successfully", async () => {
      const mockSuggestions = [
        {
          id: "33333333-3333-4333-8333-333333333333",
          name: "iPhone 13 Pro",
          slug: "iphone-13-pro",
          image: "https://example.com/iphone.png",
        },
      ]

      rpcHandler = (fn, args) => {
        if (fn === "get_search_suggestions") {
          expect(args).toEqual({ p_query: "iPhone" })
          return Promise.resolve({ data: mockSuggestions, error: null })
        }
        return Promise.resolve({ data: null, error: null })
      }

      const { getSearchSuggestions } = await import("./search")
      const result = await getSearchSuggestions("iPhone")
      expect(result).toEqual(mockSuggestions)
    })

    test("handles validation parsing errors gracefully", async () => {
      const badSuggestions = [
        {
          id: "123",
          image: "img",
          slug: "slug",
          // missing name to trigger zod validation error
        },
      ]

      rpcHandler = fn => {
        if (fn === "get_search_suggestions") {
          return Promise.resolve({ data: badSuggestions, error: null })
        }
        return Promise.resolve({ data: null, error: null })
      }

      const { getSearchSuggestions } = await import("./search")
      const result = await getSearchSuggestions("invalid")
      expect(result).toEqual([])
    })

    test("handles database RPC error gracefully", async () => {
      rpcHandler = fn => {
        if (fn === "get_search_suggestions") {
          return Promise.resolve({
            data: null,
            error: { message: "RPC error" },
          })
        }
        return Promise.resolve({ data: null, error: null })
      }

      const { getSearchSuggestions } = await import("./search")
      const result = await getSearchSuggestions("broken")
      expect(result).toEqual([])
    })
  })

  test("exports getSearchSuggestions function", async () => {
    const mod = await import("@data/search")
    expect(mod.getSearchSuggestions).toBeDefined()
    expect(typeof mod.getSearchSuggestions).toBe("function")
  })

  test("exports getAvailableFilters function", async () => {
    const mod = await import("@data/search")
    expect(mod.getAvailableFilters).toBeDefined()
    expect(typeof mod.getAvailableFilters).toBe("function")
  })

  test("exports required fetcher files", () => {
    expect(searchSource).toContain("getSearchSuggestions")
    expect(searchSource).toContain("getAvailableFilters")
  })
})
