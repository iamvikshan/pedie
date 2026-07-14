import { test, expect } from "@playwright/test"

test.describe("Product Detail Page", () => {
  test("loads product information", async ({ page }) => {
    await page.goto("/products/iphone-15-pro-max-256gb-black-titanium")
    await page.waitForLoadState("networkidle")
    await expect(page.getByText(/iphone 15 pro max/i).first()).toBeVisible()
  })

  test("returns 404 for non-existent product", async ({ page }) => {
    const response = await page.goto("/products/non-existent-product-xyz")
    expect(response?.status()).toBe(404)
  })
})
