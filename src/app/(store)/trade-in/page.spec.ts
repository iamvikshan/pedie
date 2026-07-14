import { test, expect } from "@playwright/test"

test.describe("/trade-in", () => {
  test("renders successfully", async ({ page }) => {
    const response = await page.goto("/trade-in")
    expect(response?.ok()).toBe(true)
    await expect(page.locator("h1").first()).toBeVisible()
  })
})
