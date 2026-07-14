import { test, expect } from "@playwright/test"

test.describe("SEO - Home Page", () => {
  test("has meta description", async ({ page }) => {
    await page.goto("/")
    const metaDesc = page.locator('meta[name="description"]')
    await expect(metaDesc).toHaveAttribute(
      "content",
      /refurbished|electronics|premium|pedie/i,
    )
  })
})
