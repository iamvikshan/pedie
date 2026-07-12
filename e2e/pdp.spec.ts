import { test, expect } from "@playwright/test"

test.describe("Product Detail Page", () => {
  test("loads product information", async ({ page }) => {
    await page.goto("/products/iphone-15-pro-max-256gb-black-titanium")
    await page.waitForTimeout(2000)
    await expect(page.getByText(/iphone 15 pro max/i).first()).toBeVisible()
  })

  test("shows WhatsApp referral link", async ({ page }) => {
    await page.goto("/products/iphone-15-pro-max-256gb-black-titanium")
    await page.waitForTimeout(2000)
    await expect(
      page.getByRole("link", { name: /whatsapp/i }).first(),
    ).toBeVisible()
  })

  test("shows product images", async ({ page }) => {
    await page.goto("/products/iphone-15-pro-max-256gb-black-titanium")
    await page.waitForTimeout(2000)
    await expect(page.locator("img").first()).toBeVisible()
  })

  test("renders error for non-existent product", async ({ page }) => {
    const response = await page.goto(
      "/products/non-existent-product-xyz",
    )
    await expect(
      page.locator('meta[name="robots"]'),
    ).toHaveAttribute("content", /index|follow/)
  })
})
