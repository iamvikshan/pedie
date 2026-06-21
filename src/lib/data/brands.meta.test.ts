import { readFileSync } from "fs"
import { describe, expect, test } from "bun:test"

const src = readFileSync("src/lib/data/brands.ts", "utf-8")

describe("brands data module", () => {
  test("exports getBrands async function", () => {
    expect(src).toContain("export async function getBrands")
  })

  test("imports Brand from @app-types/inventory", () => {
    expect(src).toMatch(
      /import type\s*\{\s*Brand\s*\}\s*from\s*['"]@app-types\/inventory['"]/,
    )
  })

  test("fetches from brands table via supabase", () => {
    expect(src).toMatch(/\.from\(['"]brands['"]\)/)
    expect(src).toMatch(/\.select\(['"]\*['"]\)/)
  })

  test("does not use unsafe casts", () => {
    expect(src).not.toContain("as unknown as")
    expect(src).not.toContain("as any")
  })

  test("orders by sort_order ascending", () => {
    expect(src).toMatch(/order\(['"]sort_order['"]/)
  })
})
