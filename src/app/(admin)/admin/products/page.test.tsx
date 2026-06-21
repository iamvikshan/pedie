import { describe, expect, mock, test, beforeAll } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"

/* eslint-disable @typescript-eslint/no-explicit-any */

// ── Mocks ──────────────────────────────────────────────────────────────────

beforeAll(async () => {
  await mock.module("@data/admin", () => ({
    getAdminProducts: mock(() =>
      Promise.resolve({
        data: [
          {
            id: "prod-1",
            brand: { name: "Apple" },
            name: "iPhone 15",
            slug: "apple-iphone-15",
            category: { name: "Phones" },
            created_at: "2025-06-01T10:00:00Z",
          },
        ],
        total: 1,
        page: 1,
        totalPages: 1,
      }),
    ),
    getAdminCategories: mock(() =>
      Promise.resolve([{ id: "cat-1", name: "Phones", slug: "phones" }]),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("next/link", () => ({
    default: mock(({ children, href, ...props }: Record<string, unknown>) =>
      React.createElement(
        "a",
        { href: href as string, ...props },
        children as React.ReactNode,
      ),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    useRouter: () => ({
      push: mock(),
      refresh: mock(),
    }),
    useSearchParams: () => new URLSearchParams(),
  }))
})

// Import AFTER mocking
const { ProductForm } =
  await import("@/app/(admin)/admin/_components/product-form")
const { productColumns } = await import("@/app/(admin)/admin/products/columns")

// ── Tests ──────────────────────────────────────────────────────────────────

describe("Admin Products", () => {
  describe("ProductForm", () => {
    const mockBrands = [
      { id: "brand-1", name: "Apple", slug: "apple" },
      { id: "brand-2", name: "Samsung", slug: "samsung" },
    ]
    const mockCategories = [
      { id: "cat-1", name: "Phones", slug: "phones" },
      { id: "cat-2", name: "Tablets", slug: "tablets" },
    ]

    test("renders all required form fields", () => {
      const html = renderToString(
        React.createElement(ProductForm, {
          brands: mockBrands as any,
          categories: mockCategories as any,
          onSubmit: mock(() => Promise.resolve()),
        }),
      )

      expect(html).toContain("Brand")
      expect(html).toContain("Name")
      expect(html).toContain("Slug")
      expect(html).toContain("Category")
    })

    test("renders optional fields", () => {
      const html = renderToString(
        React.createElement(ProductForm, {
          brands: mockBrands as any,
          categories: mockCategories as any,
          onSubmit: mock(() => Promise.resolve()),
        }),
      )

      expect(html).toContain("Description")
      expect(html).toContain("Technical Specifications")
    })

    test("pre-fills data when editing", () => {
      const initialData = {
        id: "prod-1",
        brand_id: "brand-1",
        name: "iPhone 15",
        slug: "apple-iphone-15",
        category_id: "cat-1",
        description: "Latest Apple phone",
        specs: { Chip: "A16 Bionic", Screen: "6.1-inch" },
      }

      const html = renderToString(
        React.createElement(ProductForm, {
          brands: mockBrands as any,
          categories: mockCategories as any,
          initialData: initialData as any,
          onSubmit: mock(() => Promise.resolve()),
        }),
      )

      expect(html).toContain("Apple")
      expect(html).toContain("iPhone 15")
      expect(html).toContain("apple-iphone-15")
      expect(html).toContain("Latest Apple phone")
    })

    test("renders submit button", () => {
      const html = renderToString(
        React.createElement(ProductForm, {
          brands: mockBrands as any,
          categories: mockCategories as any,
          onSubmit: mock(() => Promise.resolve()),
        }),
      )

      expect(html).toContain("button")
    })

    test("renders category select options", () => {
      // In custom dropdowns, closed options are not rendered in SSR HTML.
      // We verify the dropdown container and default active value is present.
      const html = renderToString(
        React.createElement(ProductForm, {
          brands: mockBrands as any,
          categories: mockCategories as any,
          onSubmit: mock(() => Promise.resolve()),
        }),
      )

      expect(html).toContain("Category")
      expect(html).toContain("No category")
    })
  })

  describe("Product Columns", () => {
    test("defines expected columns", () => {
      const columnIds = productColumns.map(
        (col: any) => col.accessorKey || col.id,
      )
      expect(columnIds).toContain("select")
      expect(columnIds).toContain("name")
      expect(columnIds).toContain("brand_name")
      expect(columnIds).toContain("price_range")
      expect(columnIds).toContain("active_listings")
    })

    test("has correct number of columns", () => {
      expect(productColumns.length).toBe(5)
    })
  })
})
