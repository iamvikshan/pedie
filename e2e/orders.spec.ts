import { test, expect } from "@playwright/test"

test.describe("Order Tracking", () => {
  test("renders for invalid order ID", async ({ page }) => {
    await page.goto(
      "/orders/00000000-0000-0000-0000-000000000000",
    )
    // Page should render without crashing
    await expect(page.locator("h1").first()).toBeVisible()
  })
})
