import { test, expect } from "@playwright/test"

test.describe("/quality", () => {
  test("renders successfully", async ({ page }) => {
    const response = await page.goto("/quality")
    expect(response?.ok()).toBe(true)
    await expect(page.locator("h1").first()).toBeVisible()
  })
})
