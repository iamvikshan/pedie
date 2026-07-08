import { describe, expect, test } from "bun:test"
import { calculateDeposit, kesToUsd, usdToKes } from "./pricing"
import { DEPOSIT_THRESHOLD_KES, KES_USD_RATE } from "@/config"

describe("usdToKes", () => {
  test("converts USD to KES at rate 130", () => {
    expect(usdToKes(100)).toBe(100 * KES_USD_RATE)
  })

  test("rounds to nearest integer", () => {
    expect(usdToKes(10.5)).toBe(Math.round(10.5 * KES_USD_RATE))
  })

  test("handles zero", () => {
    expect(usdToKes(0)).toBe(0)
  })
})

describe("kesToUsd", () => {
  test("converts KES to USD as fixed string", () => {
    expect(kesToUsd(13000)).toBe("100.00")
  })

  test("handles bad inputs gracefully", () => {
    expect(kesToUsd(NaN)).toBe("0.00")
    expect(kesToUsd(13000, 0)).toBe("0.00")
    expect(kesToUsd(13000, -10)).toBe("0.00")
  })
})

describe("calculateDeposit", () => {
  test("returns 5% for items under KES 70,000", () => {
    expect(calculateDeposit(50_000)).toBe(2500)
  })

  test("returns 10% for items at KES 70,000", () => {
    expect(calculateDeposit(DEPOSIT_THRESHOLD_KES)).toBe(7000)
  })

  test("returns 10% for items above KES 70,000", () => {
    expect(calculateDeposit(100_000)).toBe(10_000)
  })

  test("handles small amounts", () => {
    expect(calculateDeposit(1000)).toBe(50)
  })
})
