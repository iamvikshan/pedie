/* eslint-disable unicorn/no-thenable */
import { describe, expect, mock, test, beforeAll } from "bun:test"
import { readFileSync } from "fs"
import { resolve } from "path"

type MockQueryBuilder = {
  select: () => MockQueryBuilder
  eq: () => MockQueryBuilder
  neq: () => MockQueryBuilder
  in: () => MockQueryBuilder
  not: () => MockQueryBuilder
  or: () => MockQueryBuilder
  order: () => MockQueryBuilder
  limit: () => MockQueryBuilder
  single: () => Promise<{ data: unknown; error: unknown }>
  maybeSingle: () => Promise<{ data: unknown; error: unknown }>
  then: <TResult1 = { data: unknown; error: unknown }, TResult2 = never>(
    onfulfilled?:
      | ((value: {
          data: unknown
          error: unknown
        }) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) => Promise<TResult1 | TResult2>
}

const createMockQueryBuilder = (
  data: unknown,
  error: unknown = null,
): MockQueryBuilder => {
  const dataArray = Array.isArray(data) ? data : [data]
  const firstElement = dataArray[0]
  const builder: MockQueryBuilder = {
    select: () => builder,
    eq: () => builder,
    neq: () => builder,
    in: () => builder,
    not: () => builder,
    or: () => builder,
    order: () => builder,
    limit: () => builder,
    single: () => Promise.resolve({ data: firstElement, error }),
    maybeSingle: () => Promise.resolve({ data: firstElement, error }),
    then: <TResult1 = { data: unknown; error: unknown }, TResult2 = never>(
      resolveFn?:
        | ((value: {
            data: unknown
            error: unknown
          }) => TResult1 | PromiseLike<TResult1>)
        | null,
      rejectFn?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ) => {
      const promise = Promise.resolve({ data, error })
      return promise.then(resolveFn, rejectFn)
    },
  }
  return builder
}

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() =>
      Promise.resolve({
        from: mock(table => {
          if (table === "categories") {
            return createMockQueryBuilder([
              { id: "cat-1", name: "Phones", slug: "phones", parent_id: null },
            ])
          }
          const mockData = [
            {
              id: "11111111-1111-4111-8111-111111111111",
              sku: "L1",
              product_id: "22222222-2222-4222-8222-222222222222",
              retail_price: 30000,
              sale_price: null,
              checkout_price: 30000,
              is_sale: false,
              discount_pct: 0,
              save_w_pedie_pct: 0,
              featured_deal: false,
              msrp: null,
              quantity: 1,
              status: "active" as const,
              listing_type: "standard" as const,
              condition: "excellent" as const,
              source: null,
              source_url: null,
              images: null,
              includes: null,
              notes: null,
              created_at: "2025-06-01T00:00:00Z",
              updated_at: "2025-06-01T00:00:00Z",
              color: "Black",
              color_family: "black",
              color_hex: "#000000",
              storage: "128GB",
              battery_health: 90,
              product: {
                id: "22222222-2222-4222-8222-222222222222",
                name: "Phone A",
                slug: "phone-a",
                brand_id: "33333333-3333-4333-8333-333333333333",
                description: null,
                specs: null,
                key_features: null,
                image: null,
                is_active: true,
                average_rating: null,
                review_count: 0,
                brand: {
                  id: "33333333-3333-4333-8333-333333333333",
                  name: "Apple",
                  slug: "apple",
                  logo: null,
                  website: null,
                  is_active: true,
                  sort_order: 1,
                },
              },
            },
            {
              id: "11111111-1111-4111-8111-222222222222",
              sku: "L2",
              product_id: "22222222-2222-4222-8222-444444444444",
              retail_price: 40000,
              sale_price: null,
              checkout_price: 40000,
              is_sale: false,
              discount_pct: 0,
              save_w_pedie_pct: 0,
              featured_deal: false,
              msrp: null,
              quantity: 1,
              status: "active" as const,
              listing_type: "standard" as const,
              condition: "excellent" as const,
              source: null,
              source_url: null,
              images: null,
              includes: null,
              notes: null,
              created_at: "2025-06-01T00:00:00Z",
              updated_at: "2025-06-01T00:00:00Z",
              color: "White",
              color_family: "white",
              color_hex: "#ffffff",
              storage: "256GB",
              battery_health: 85,
              product: {
                id: "22222222-2222-4222-8222-444444444444",
                name: "Phone B",
                slug: "phone-b",
                brand_id: "33333333-3333-4333-8333-444444444444",
                description: null,
                specs: null,
                key_features: null,
                image: null,
                is_active: true,
                average_rating: null,
                review_count: 0,
                brand: {
                  id: "33333333-3333-4333-8333-444444444444",
                  name: "Samsung",
                  slug: "samsung",
                  logo: null,
                  website: null,
                  is_active: true,
                  sort_order: 2,
                },
              },
            },
          ]
          return createMockQueryBuilder(mockData)
        }),
      }),
    ),
  }))
})

import {
  getFeaturedListings,
  getLatestListings,
  getListingsByCategory,
} from "./products"

describe("Products Data Functions", () => {
  const SOURCE = readFileSync(resolve("src/lib/data/products.ts"), "utf-8")

  test("getFeaturedListings returns listings", async () => {
    const listings = await getFeaturedListings()
    expect(Array.isArray(listings)).toBe(true)
    expect(listings.length).toBe(2)
    expect(listings[0]?.sku).toBe("L1")
  })

  test("getLatestListings returns listings", async () => {
    const listings = await getLatestListings()
    expect(Array.isArray(listings)).toBe(true)
    expect(listings.length).toBe(2)
    expect(listings[0]?.sku).toBe("L1")
  })

  test("getListingsByCategory returns listings", async () => {
    const listings = await getListingsByCategory("phones")
    expect(Array.isArray(listings)).toBe(true)
    expect(listings.length).toBe(2)
    expect(listings[0]?.sku).toBe("L1")
  })

  test("getRelatedListings uses active status filter", () => {
    expect(SOURCE).toContain('.eq("status", "active")')
  })
})
