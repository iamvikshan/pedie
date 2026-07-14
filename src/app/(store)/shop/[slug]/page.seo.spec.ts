import { test, expect } from "@playwright/test"

test.describe("SEO - Category Page", () => {
  test("has meta description", async ({ page }) => {
    await page.goto("/shop/smartphones")
    await page.waitForLoadState("networkidle")
    const metaDesc = page.locator('meta[name="description"]')
    await expect(metaDesc).toBeVisible()
  })
})
