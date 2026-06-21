import { beforeEach, describe, expect, mock, test, beforeAll } from "bun:test"
import React from "react"
import type {
  Category,
  Listing,
  ProductFamily,
  ProductWithBrand,
} from "@app-types/inventory"
import { render, screen } from "@tests/utils"

const mockNotFound = mock(() => {
  throw new Error("NEXT_NOT_FOUND")
})

const mockGetProductFamilyBySlug = mock(() =>
  Promise.resolve(null as ProductFamily | null),
)
const mockGetRelatedListings = mock(() => Promise.resolve([] as Listing[]))
const mockGetCategoryBreadcrumb = mock(() =>
  Promise.resolve([] as { name: string; slug: string }[]),
)
const mockGetPrimaryCategoryForProduct = mock(() =>
  Promise.resolve(null as Category | null),
)

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    notFound: mockNotFound,
  }))
})

beforeAll(async () => {
  await mock.module("@data/products", () => ({
    getFamilyBySlug: mockGetProductFamilyBySlug,
    getRelatedListings: mockGetRelatedListings,
  }))
})

beforeAll(async () => {
  await mock.module("@data/categories", () => ({
    getCategoryBreadcrumb: mockGetCategoryBreadcrumb,
    getPrimaryCategoryForProduct: mockGetPrimaryCategoryForProduct,
  }))
})

beforeAll(async () => {
  await mock.module("@data/reviews", () => ({
    getProductReviews: mock(() => Promise.resolve({ data: [], total: 0 })),
    getReviewStats: mock(() =>
      Promise.resolve({
        averageRating: 5,
        totalReviews: 0,
        ratingDistribution: {},
      }),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("@/app/(store)/_components/breadcrumbs", () => ({
    Breadcrumbs: ({
      segments,
    }: {
      segments: { name: string; href?: string }[]
    }) =>
      React.createElement(
        "nav",
        { "aria-label": "Breadcrumb", "data-testid": "breadcrumbs" },
        segments.map(segment => segment.name).join(" > "),
      ),
  }))
})

beforeAll(async () => {
  await mock.module(
    "@/app/(store)/products/[slug]/_components/image-gallery",
    () => ({
      ImageGallery: ({ productName }: { productName: string }) =>
        React.createElement(
          "div",
          { "data-testid": "image-gallery" },
          productName,
        ),
    }),
  )
})

beforeAll(async () => {
  await mock.module("@components/listing/productSpecs", () => ({
    ProductSpecs: ({ specs }: { specs: Record<string, unknown> | null }) =>
      React.createElement(
        "div",
        { "data-testid": "product-specs" },
        specs ? Object.keys(specs).join(", ") : "no specs",
      ),
  }))
})

beforeAll(async () => {
  await mock.module("@components/listing/productDescription", () => ({
    ProductDescription: ({
      description,
      keyFeatures,
    }: {
      description: string
      keyFeatures: string[] | null
    }) =>
      React.createElement(
        "div",
        { "data-testid": "product-description" },
        `${description} ${(keyFeatures ?? []).join(", ")}`,
      ),
  }))
})

beforeAll(async () => {
  await mock.module(
    "@/app/(store)/products/[slug]/_components/similar-listings",
    () => ({
      SimilarListings: ({ listings }: { listings: Listing[] }) =>
        React.createElement(
          "div",
          { "data-testid": "similar-listings" },
          `Similar listings: ${listings.length.toString()}`,
        ),
    }),
  )
})

beforeAll(async () => {
  await mock.module(
    "@/app/(store)/products/[slug]/_components/product-detail-client",
    () => ({
      default: ({
        family,
        product,
      }: {
        family: ProductFamily
        product: ProductWithBrand
      }) =>
        React.createElement(
          "div",
          { "data-testid": "product-detail-client" },
          React.createElement(
            "h1",
            {},
            `${product.brand.name} ${product.name}`,
          ),
          ` (${family.variantCount.toString()})`,
        ),
    }),
  )
})

const mockProduct: ProductWithBrand = {
  id: "product-1",
  name: "iPhone 15 Pro",
  slug: "apple-iphone-15-pro",
  brand_id: "brand-1",
  description: "Titanium flagship phone",
  specs: { display: "6.1-inch", chip: "A17 Pro" },
  image: "https://example.com/iphone-15-pro.jpg",
  is_active: true,
  average_rating: null,
  review_count: null,
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
  fts: null,
  brand: {
    id: "brand-1",
    name: "Apple",
    slug: "apple",
    logo: null,
    website: null,
    is_active: true,
    sort_order: 1,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
  },
}

const mockRepresentative: Listing = {
  id: "listing-1",
  sku: "IP15PRO-256-BLK",
  product_id: "product-1",
  storage: "256GB",
  color: "Black Titanium",
  color_family: null,
  color_hex: null,
  condition: "excellent",
  battery_health: 99,
  retail_price: 89999,
  sale_price: 79999,
  checkout_price: 79999,
  msrp: null,
  discount_pct: 11,
  save_w_pedie_pct: 0,
  is_sale: true,
  featured_deal: false,
  featured_override: null,
  landed_cost: 70000,
  gross_margin_pct: 12.5,
  source: null,
  source_url: null,
  images: ["https://example.com/listing-1.jpg"],
  listing_type: "standard",
  includes: ["USB-C cable"],
  admin_notes: null,
  quantity: 2,
  status: "active",
  notes: null,
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
  product: mockProduct,
}

const mockProductFamily: ProductFamily = {
  product: mockProduct,
  listings: [
    mockRepresentative,
    {
      ...mockRepresentative,
      id: "listing-2",
      sku: "IP15PRO-512-BLK",
      storage: "512GB",
      retail_price: 99999,
      sale_price: null,
      checkout_price: 99999,
      is_sale: false,
    },
  ],
  representative: mockRepresentative,
  variantCount: 2,
}

const mockRelatedListings: Listing[] = [
  {
    ...mockRepresentative,
    id: "listing-3",
    sku: "IP14-128-BLU",
    product_id: "product-2",
    retail_price: 65999,
    sale_price: null,
    checkout_price: 65999,
    is_sale: false,
    product: {
      ...mockProduct,
      id: "product-2",
      name: "iPhone 14",
      slug: "apple-iphone-14",
    },
  },
]

const mockPrimaryCategory: Category = {
  id: "category-1",
  name: "Phones",
  slug: "phones",
  description: null,
  image: null,
  is_active: true,
  parent_id: null,
  sort_order: 1,
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
}

const { default: ProductPage, generateMetadata } =
  await import("@/app/(store)/products/[slug]/page")

// Leverage top-level await and Bun's native file API
const src = await Bun.file("src/app/(store)/products/[slug]/page.tsx").text()
const clientSrc = await Bun.file(
  "src/app/(store)/products/[slug]/_components/product-detail-client.tsx",
).text()

describe("Product Detail Page", () => {
  beforeEach(() => {
    document.body.innerHTML = ""

    mockNotFound.mockClear()
    mockGetProductFamilyBySlug.mockClear()
    mockGetRelatedListings.mockClear()
    mockGetCategoryBreadcrumb.mockClear()
    mockGetPrimaryCategoryForProduct.mockClear()

    mockGetProductFamilyBySlug.mockResolvedValue(mockProductFamily)
    mockGetRelatedListings.mockResolvedValue(mockRelatedListings)
    mockGetCategoryBreadcrumb.mockResolvedValue([
      { name: "Phones", slug: "phones" },
    ])
    mockGetPrimaryCategoryForProduct.mockResolvedValue(mockPrimaryCategory)
  })

  test("generateMetadata includes the product brand and name in the title", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: mockProduct.slug }),
      searchParams: Promise.resolve({}),
    })

    expect(mockGetProductFamilyBySlug).toHaveBeenCalledWith(mockProduct.slug)
    expect(metadata.title).toContain(mockProduct.brand.name)
    expect(metadata.title).toContain(mockProduct.name)
  })

  test("generateMetadata description uses the representative effective price", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: mockProduct.slug }),
      searchParams: Promise.resolve({}),
    })

    expect(metadata.description).toContain("KES 79,999")
    expect(metadata.description).toContain("2 variants available")
  })

  test("renders the product page using fetched family, category, and related listings", async () => {
    const page = await ProductPage({
      params: Promise.resolve({ slug: mockProduct.slug }),
      searchParams: Promise.resolve({}),
    })

    render(page)

    expect(
      screen.getByRole("heading", {
        name: `${mockProduct.brand.name} ${mockProduct.name}`,
      }),
    ).toBeInTheDocument()
    expect(screen.getByTestId("breadcrumbs")).toHaveTextContent(
      `Phones > ${mockProduct.brand.name} ${mockProduct.name}`,
    )
    expect(screen.getByTestId("similar-listings")).toHaveTextContent(
      "Similar listings: 1",
    )
    expect(mockGetRelatedListings).toHaveBeenCalledWith(mockProduct.id)
    expect(mockGetPrimaryCategoryForProduct).toHaveBeenCalledWith(
      mockProduct.id,
    )
  })

  test("calls notFound() when the product family is missing", async () => {
    mockGetProductFamilyBySlug.mockResolvedValueOnce(null)

    let thrownError: Error | null = null
    try {
      await ProductPage({
        params: Promise.resolve({ slug: "missing-product" }),
        searchParams: Promise.resolve({}),
      })
    } catch (e) {
      thrownError = e as Error
    }

    expect(thrownError).not.toBeNull()
    expect(thrownError?.message).toBe("NEXT_NOT_FOUND")

    expect(mockGetProductFamilyBySlug).toHaveBeenCalledWith("missing-product")
    expect(mockNotFound).toHaveBeenCalledTimes(1)
  })
})

describe("Product Detail Page structure", () => {
  test("imports getFamilyBySlug", () => {
    expect(src).toContain("getFamilyBySlug")
  })

  test("builds breadcrumb context from the product-category junction", () => {
    expect(src).toContain("getPrimaryCategoryForProduct(product.id)")
  })

  test("uses VariantSelector component (in client wrapper)", () => {
    expect(clientSrc).toContain("<VariantSelector")
  })

  test("fetches related listings with product id only", () => {
    expect(src).toContain("getRelatedListings(product.id)")
    expect(src).not.toMatch(/getRelatedListings\([^)]*,[^)]*\)/)
  })
})
