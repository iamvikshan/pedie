import { test, expect } from "@playwright/test"

test.describe("Shop", () => {
  test("shop page loads with product grid", async ({ page }) => {
    await page.goto("/shop")
    await expect(page).toHaveTitle(/Shop/)
    await page.waitForLoadState("networkidle")
    await expect(
      page.getByText(/iphone|samsung|macbook|ipad/i).first(),
    ).toBeVisible()
  })
})
