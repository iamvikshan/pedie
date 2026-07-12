import { test, expect } from "@playwright/test"

const EXISTING_PAGES = [
  "/privacy",
  "/quality",
  "/repairs",
  "/trade-in",
] as const

test.describe("Static Pages", () => {
  for (const path of EXISTING_PAGES) {
    test(`${path} loads successfully`, async ({ page }) => {
      const response = await page.goto(path)
      expect(response?.ok()).toBe(true)
    })
  }
})
