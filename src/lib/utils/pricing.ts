import { KES_USD_RATE } from "@/config"

/** Convert USD to KES, rounded to the nearest integer. */
export function usdToKes(usd: number): number {
  return Math.round(usd * KES_USD_RATE)
}

/** Convert KES to USD as a fixed-2-decimal string. Safe against bad input. */
export function kesToUsd(kes: number, rate: number = KES_USD_RATE): string {
  if (!Number.isFinite(kes) || !Number.isFinite(rate) || rate <= 0) {
    return "0.00"
  }
  return (kes / rate).toFixed(2)
}
