import { describe, expect, test } from "bun:test"
import { formatPrice, getDisplayPricing } from "./format"

describe("formatPrice", () => {
  test("formats amount with KES prefix", () => {
    const result = formatPrice(50000)
    expect(result).toStartWith("KES ")
    expect(result).toContain("50")
  })

  test("formats zero", () => {
    expect(formatPrice(0)).toBe("KES 0")
  })
})

describe("getDisplayPricing", () => {
  test("returns standard pricing when there is no sale or market savings", () => {
    const result = getDisplayPricing({
      sale_price: 80000,
      list_price: 80000,
      msrp: 82000,
      primary_badge_type: null,
      primary_badge_pct: null,
    })
    expect(result).toEqual({
      displayPrice: 80000,
      strikethroughPrice: null,
      badgeText: null,
      badgeType: null,
    })
  })

  test("returns Flash Sale when primary_badge_type is flash_sale", () => {
    const result = getDisplayPricing({
      sale_price: 75000,
      list_price: 80000,
      msrp: null,
      primary_badge_type: "flash_sale",
      primary_badge_pct: 6,
    })
    expect(result).toEqual({
      displayPrice: 75000,
      strikethroughPrice: 80000,
      badgeText: "-6%",
      badgeType: "flash_sale",
    })
  })

  test("returns savings when primary_badge_type is savings", () => {
    const result = getDisplayPricing({
      sale_price: 80000,
      list_price: 80000,
      msrp: 100000,
      primary_badge_type: "savings",
      primary_badge_pct: 20,
    })
    expect(result).toEqual({
      displayPrice: 80000,
      strikethroughPrice: 100000,
      badgeText: "-20%",
      badgeType: "savings",
    })
  })

  test("preserves discount_badge when primary_badge_type is sale and primary_badge_pct is null", () => {
    const result = getDisplayPricing({
      sale_price: 85000,
      list_price: 95000,
      primary_badge_type: "sale",
      primary_badge_pct: null,
      discount_badge: "11% OFF",
    })
    expect(result).toEqual({
      displayPrice: 85000,
      strikethroughPrice: 95000,
      badgeText: "11% OFF",
      badgeType: "deal",
    })
  })

  test("returns standard discount when primary_badge_type is deal", () => {
    const result = getDisplayPricing({
      sale_price: 75000,
      list_price: 80000,
      msrp: null,
      primary_badge_type: "deal",
      primary_badge_pct: 6,
    })
    expect(result).toEqual({
      displayPrice: 75000,
      strikethroughPrice: 80000,
      badgeText: "-6%",
      badgeType: "deal",
    })
  })
})
