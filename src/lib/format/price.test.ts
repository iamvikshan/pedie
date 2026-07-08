import { describe, expect, test } from "bun:test"
import { formatKes, getDisplayPricing } from "./price"

describe("formatKes", () => {
  test("formats amount with KES prefix", () => {
    const result = formatKes(50000)
    expect(result).toStartWith("KES ")
    expect(result).toContain("50")
  })

  test("formats zero", () => {
    expect(formatKes(0)).toBe("KES 0")
  })
})

describe("getDisplayPricing", () => {
  test("returns standard pricing when there is no sale or market savings", () => {
    const result = getDisplayPricing({
      checkout_price: 80000,
      retail_price: 80000,
      msrp: 82000,
      is_sale: false,
      featured_deal: false,
    })
    expect(result).toEqual({
      displayPrice: 80000,
      strikethroughPrice: null,
      badgeText: null,
      badgeType: null,
    })
  })

  test("returns Flash Sale when featured_deal is true and is_sale is true", () => {
    const result = getDisplayPricing({
      checkout_price: 75000,
      retail_price: 80000,
      msrp: null,
      is_sale: true,
      featured_deal: true,
    })
    expect(result).toEqual({
      displayPrice: 75000,
      strikethroughPrice: 80000,
      badgeText: "Flash Sale",
      badgeType: "flash_sale",
    })
  })

  test("returns savings and skips Flash Sale if featured_deal is true but is_sale is false", () => {
    const result = getDisplayPricing({
      checkout_price: 80000,
      retail_price: 80000,
      msrp: 100000,
      is_sale: false,
      featured_deal: true,
    })
    expect(result).toEqual({
      displayPrice: 80000,
      strikethroughPrice: 100000,
      badgeText: "-20%",
      badgeType: "savings",
    })
  })

  test("returns standard discount when is_sale is true but featured_deal is false", () => {
    const result = getDisplayPricing({
      checkout_price: 75000,
      retail_price: 80000,
      msrp: null,
      is_sale: true,
      featured_deal: false,
    })
    expect(result).toEqual({
      displayPrice: 75000,
      strikethroughPrice: 80000,
      badgeText: "-6%",
      badgeType: "deal",
    })
  })
})
