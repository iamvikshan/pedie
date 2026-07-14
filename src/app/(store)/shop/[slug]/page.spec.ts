import { test, expect } from "@playwright/test"

test.describe("Category Page", () => {
  test("shows products for valid category", async ({ page }) => {
    await page.goto("/shop/smartphones")
    await page.waitForLoadState("networkidle")
    await expect(page.getByText(/iphone|samsung|pixel/i).first()).toBeVisible()
  })
})
