import { test, expect } from "@playwright/test"

test.describe("/privacy", () => {
  test("renders successfully", async ({ page }) => {
    const response = await page.goto("/privacy")
    expect(response?.ok()).toBe(true)
    await expect(page.locator("h1").first()).toBeVisible()
  })
})
