import { test, expect } from "@playwright/test"

test.describe("SEO - Confirmation Page", () => {
  test("renders without order ID redirect", async ({ page }) => {
    await page.goto("/checkout/confirmation")
    await expect(page).toHaveURL(/\/checkout\/confirmation/)
  })
})
