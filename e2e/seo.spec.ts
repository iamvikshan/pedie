import { test, expect } from "@playwright/test"

test.describe("SEO Metadata", () => {
  test("homepage has meta description", async ({ page }) => {
    await page.goto("/")
    const metaDesc = page.locator('meta[name="description"]')
    await expect(metaDesc).toHaveAttribute(
      "content",
      /refurbished|electronics|premium|pedie/i,
    )
  })

  test("product page has OG tags", async ({ page }) => {
    await page.goto("/products/iphone-15-pro-max-256gb-black-titanium")
    await page.waitForTimeout(2000)
    const ogTitle = page.locator('meta[property="og:title"]')
    await expect(ogTitle).toHaveAttribute("content", /iphone/i)
  })
})
