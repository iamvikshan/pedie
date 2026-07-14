import { test, expect } from "@playwright/test"

test.describe("Search", () => {
  test("shows empty state when no query", async ({ page }) => {
    await page.goto("/search")
    await expect(page.getByText(/search for refurbished/i)).toBeVisible()
  })

  test("returns results for valid query", async ({ page }) => {
    await page.goto("/search?q=iphone")
    await page.waitForLoadState("networkidle")
    await expect(page.getByText(/iphone/i).first()).toBeVisible()
  })
})
