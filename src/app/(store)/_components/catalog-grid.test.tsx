import { describe, expect, test } from "bun:test"
import type { Listing } from "@app-types/inventory"
import { CatalogGrid } from "./catalog-grid"
import React from "react"
import { mockNextLink, mockNextImage, render, screen } from "@tests/utils"

mockNextLink()
mockNextImage()

const mockListings: Listing[] = [
  {
    id: "1",
    sku: "LST-001",
    product_id: "PROD-001",
    storage: "128GB",
    color: "Black",
    color_family: null,
    color_hex: null,
    condition: "excellent",
    battery_health: 95,
    retail_price: 50000,
    sale_price: null,
    checkout_price: 50000,
    msrp: null,
    discount_pct: 0,
    save_w_pedie_pct: 0,
    is_sale: false,
    featured_deal: false,
    source: "eBay",
    source_url: "https://ebay.com/1",
    images: ["/img1.jpg"],
    listing_type: "standard" as const,
    includes: null,
    quantity: 1,
    status: "active",
    notes: null,
    created_at: "2023-01-01T00:00:00Z",
    updated_at: "2023-01-01T00:00:00Z",
    product: {
      id: "PROD-001",
      name: "iPhone 12",
      slug: "apple-iphone-12",
      brand_id: "b1",
      description: "A great phone",
      specs: null,
      image: "/img1.jpg",
      is_active: true,
      average_rating: null,
      review_count: null,
      brand: {
        id: "b1",
        name: "Apple",
        slug: "apple",
        logo: null,
        website: null,
        is_active: true,
        sort_order: 1,
      },
    },
  },
]

describe("CatalogGrid", () => {
  test("renders CatalogCard for each item", () => {
    render(<CatalogGrid items={mockListings} />)

    expect(screen.getByText("iPhone 12")).toBeInTheDocument()
    expect(screen.getByText(/50,000/)).toBeInTheDocument()
  })

  test("shows empty state when no items", () => {
    render(<CatalogGrid items={[]} />)

    expect(screen.getByText("No items found")).toBeInTheDocument()
    expect(
      screen.getByText(/couldn't find any items matching/),
    ).toBeInTheDocument()
  })
})
