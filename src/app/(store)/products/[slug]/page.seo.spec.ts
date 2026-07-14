import { test, expect } from "@playwright/test"

test.describe("SEO - Product Page", () => {
  test("has OG tags", async ({ page }) => {
    await page.goto("/products/iphone-15-pro-max-256gb-black-titanium")
    await page.waitForLoadState("networkidle")
    const ogTitle = page.locator('meta[property="og:title"]')
    await expect(ogTitle).toHaveAttribute("content", /iphone/i)
  })
})
