import { test, expect } from "@playwright/test"

test.describe("/repairs", () => {
  test("renders successfully", async ({ page }) => {
    const response = await page.goto("/repairs")
    expect(response?.ok()).toBe(true)
    await expect(page.locator("h1").first()).toBeVisible()
  })
})
