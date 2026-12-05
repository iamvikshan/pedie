import {
  activeOfferSchema,
  catalogFiltersSchema,
  getPdpDataRpcResponseSchema,
  pdpActiveOfferSchema,
  pdpSiblingVariantSchema,
  siblingVariantSchema,
} from "@schemas/offers"
import { describe, expect, it } from "bun:test"

const samplePdp = {
  product_id: "11111111-1111-4111-8111-111111111111",
  product_name: "iPhone 13",
  product_slug: "iphone-13",
  description: "Refurbished iPhone 13",
  image: "products/iphone13.webp",
  attributes: [
    { label: "Chip", value: "A15 Bionic" },
    { label: "Screen", value: "6.1-inch" },
  ],
  brand: { name: "Apple", slug: "apple" },
  category: { name: "Phones", slug: "phones" },
  seo: { title: "Buy iPhone 13", description: "Great phone" },
  reviews: { average_rating: 4.5, total_reviews: 12 },
  variants: [
    {
      product_id: "22222222-2222-4222-8222-222222222222",
      storage: "128GB",
      color: "Midnight",
      color_hex: "#000000",
      color_is_light: false,
      image: "products/iphone13-midnight.webp",
      slug: "iphone-13-midnight-128gb",
      offers: [
        {
          offer_id: "33333333-3333-4333-8333-333333333333",
          sku: "SKU-1",
          condition: "excellent",
          battery_health: 90,
          list_price: 75000,
          sale_price: 65000,
          msrp: null,
          inventory_level: 3,
          images: ["products/offer1.webp"],
          metadata: {
            cosmetic_notes: "Minor wear",
            defects: [],
            highlights: [],
          },
          includes: ["Charger"],
          offer_type: "standard",
          deposit: null,
          cta: {
            kind: "add_to_bag",
            bag_type: "standard",
            label: "Add to Bag",
            url: null,
          },
          discount_badge: "10% OFF",
        },
      ],
    },
  ],
}

describe("getPdpDataRpcResponseSchema", () => {
  it("parses a realistic get_pdp_data payload", () => {
    const result = getPdpDataRpcResponseSchema.safeParse(samplePdp)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.product_id).toBe(
        "11111111-1111-4111-8111-111111111111",
      )
      expect(result.data.brand.name).toBe("Apple")
      expect(result.data.variants[0]?.offers[0]?.offer_type).toBe("standard")
      // CTA descriptor is DB-resolved and required; source_url never surfaces.
      expect(result.data.variants[0]?.offers[0]?.cta.kind).toBe("add_to_bag")
      expect(result.data.variants[0]?.offers[0]?.cta.label).toBe("Add to Bag")
    }
  })

  it("parses attributes as an array of { label, value } spec pairs", () => {
    const result = getPdpDataRpcResponseSchema.safeParse(samplePdp)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.attributes?.[0]?.label).toBe("Chip")
    }
  })

  it("accepts null/empty attributes", () => {
    const empty = { ...samplePdp, attributes: null }
    expect(getPdpDataRpcResponseSchema.safeParse(empty).success).toBe(true)
  })

  it("rejects attributes whose label is not a string", () => {
    const bad = {
      ...samplePdp,
      attributes: [{ label: 5, value: "x" }],
    }
    expect(getPdpDataRpcResponseSchema.safeParse(bad).success).toBe(false)
  })
})

describe("pdpSiblingVariantSchema", () => {
  it("round-trips a variant with nested offers", () => {
    const variant = samplePdp.variants[0]
    expect(variant && pdpSiblingVariantSchema.safeParse(variant).success).toBe(
      true,
    )
    expect(
      variant && pdpActiveOfferSchema.safeParse(variant.offers[0]).success,
    ).toBe(true)
  })
})

describe("activeOfferSchema", () => {
  it("accepts a flattened offer enriched with color/storage (notes deprecated)", () => {
    const flatBase = samplePdp.variants[0]?.offers[0]
    expect(flatBase).toBeDefined()
    const flat = {
      ...flatBase,
      color: "Midnight",
      storage: "128GB",
    }
    expect(activeOfferSchema.safeParse(flat).success).toBe(true)
  })

  it("surfaces cosmetic_notes via metadata, not a top-level notes field", () => {
    const parsed = activeOfferSchema.safeParse({
      ...samplePdp.variants[0]?.offers[0],
      color: "Midnight",
      storage: "128GB",
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.metadata?.cosmetic_notes).toBe("Minor wear")
      expect((parsed.data as Record<string, unknown>).notes).toBeUndefined()
    }
  })
})

describe("siblingVariantSchema", () => {
  it("accepts a sibling variant with offers hoisted out", () => {
    const variantSrc = samplePdp.variants[0]
    const { offers: _offers, ...sibling } = variantSrc ?? {}
    expect(siblingVariantSchema.safeParse(sibling).success).toBe(true)
  })
})

describe("catalogFiltersSchema", () => {
  it("parses optional filter arrays derived from base sub-schemas", () => {
    const result = catalogFiltersSchema.safeParse({
      category: ["phones"],
      brand: ["apple"],
      condition: ["excellent"],
      storage: ["128GB"],
      color_family: ["black"],
      attributes: { memory: ["8GB", "16GB"] },
      priceMin: 1000,
      priceMax: 90000,
    })
    expect(result.success).toBe(true)
  })

  it("passes through an empty filter set", () => {
    expect(catalogFiltersSchema.safeParse({}).success).toBe(true)
  })
})
