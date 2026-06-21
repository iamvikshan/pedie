import { describe, expect, mock, test, beforeAll } from "bun:test"
import { readFileSync } from "fs"
import { resolve } from "path"
import React from "react"
import { renderToString } from "react-dom/server"

const searchPageSource = readFileSync(
  resolve("src/app/(store)/search/page.tsx"),
  "utf-8",
)

// Mock search data
beforeAll(async () => {
  await mock.module("@data/search", () => ({
    searchListings: mock((query: string) => {
      if (query === "iphone") {
        return Promise.resolve({
          data: [
            {
              id: "uuid-1",
              sku: "PD-S001",
              product_id: "prod-1",
              condition: "excellent" as const,
              retail_price: 45000,
              sale_price: null,
              checkout_price: 45000,
              storage: "128GB",
              color: "Black",
              battery_health: 92,
              is_featured: false,
              listing_type: "standard" as const,
              ram: null,
              landed_cost: 40000,
              warranty_months: null,
              attributes: null,
              includes: null,
              admin_notes: null,
              quantity: 1,
              status: "active",
              images: [],
              source: null,
              source_id: null,
              source_url: null,
              notes: null,
              created_at: "2024-01-01",
              updated_at: "2024-01-01",
              product: {
                id: "prod-1",
                name: "iPhone 13",
                slug: "apple-iphone-13",
                brand_id: "b1",
                description: null,
                specs: null,
                key_features: null,
                images: null,
                is_active: true,
                created_at: "2024-01-01",
                updated_at: "2024-01-01",
                fts: null,
                brand: {
                  id: "b1",
                  name: "Apple",
                  slug: "apple",
                  logo_url: null,
                  website_url: null,
                  is_active: true,
                  sort_order: 1,
                  created_at: "2024-01-01",
                  updated_at: "2024-01-01",
                },
              },
            },
          ],
          total: 1,
          page: 1,
          perPage: 12,
          totalPages: 1,
        })
      }
      return Promise.resolve({
        data: [],
        total: 0,
        page: 1,
        perPage: 12,
        totalPages: 0,
      })
    }),
    getAvailableFilters: mock(() =>
      Promise.resolve({
        conditions: ["excellent", "good"],
        storages: ["128GB", "256GB"],
        colors: ["Black"],
        brands: ["Apple"],
        priceRange: { min: 30000, max: 90000 },
        categories: [],
      }),
    ),
  }))
})

// Mock next/link and next/image
beforeAll(async () => {
  await mock.module("next/link", () => ({
    default: mock(
      ({
        children,
        href,
        ...props
      }: {
        children: React.ReactNode
        href: string
        [key: string]: unknown
      }) => React.createElement("a", { href, ...props }, children),
    ),
  }))
})
beforeAll(async () => {
  await mock.module("next/image", () => ({
    default: mock(
      (props: { src: string; alt: string; [key: string]: unknown }) =>
        React.createElement("img", { src: props.src, alt: props.alt }),
    ),
  }))
})

// Mock FilterSidebar (client component with hooks)
beforeAll(async () => {
  await mock.module("@components/search/filter-sidebar", () => ({
    FilterSidebar: mock(({ query }: { filters: unknown; query: string }) =>
      React.createElement(
        "div",
        { "data-testid": "filter-sidebar" },
        `filters for ${query}`,
      ),
    ),
  }))
})

// Mock next/navigation for useSearchParams
beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    useRouter: mock(() => ({ push: mock(), replace: mock() })),
    useSearchParams: mock(() => ({
      get: mock(() => null),
      getAll: mock(() => []),
    })),
  }))
})

const { default: SearchPage } = await import("@/app/(store)/search/page")

describe("SearchPage", () => {
  test("renders search results for query", async () => {
    const page = await SearchPage({
      searchParams: Promise.resolve({ q: "iphone" }),
    })
    const html = renderToString(page)

    expect(html).toContain("iphone")
    expect(html).toMatch(/1<!-- --> <!-- -->Result/)
    expect(html).toContain("iPhone 13")
  })

  test("shows empty state for no results", async () => {
    const page = await SearchPage({
      searchParams: Promise.resolve({ q: "nonexistent" }),
    })
    const html = renderToString(page)

    expect(html).toContain("No items found")
    expect(html).toMatch(/0<!-- --> <!-- -->Results/)
  })

  test("shows prompt when no query provided", async () => {
    const page = await SearchPage({
      searchParams: Promise.resolve({}),
    })
    const html = renderToString(page)

    expect(html).toContain("Search for refurbished devices")
  })

  test("imports FilterSidebar component", () => {
    expect(searchPageSource).toContain("FilterSidebar")
  })

  test("calls getAvailableFilters for filter sidebar", () => {
    expect(searchPageSource).toContain("getAvailableFilters")
  })

  test("uses parseCatalogParams to parse unified filters", () => {
    expect(searchPageSource).toContain("parseCatalogParams")
  })
})
