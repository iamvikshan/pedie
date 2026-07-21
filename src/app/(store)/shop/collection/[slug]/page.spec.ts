import { test, expect } from "@playwright/test"

test.describe("/shop/collection/[slug]", () => {
  test("renders the hot-deals collection", async ({ page }) => {
    const response = await page.goto("/shop/collection/hot-deals")
    expect(response?.ok()).toBe(true)
  })
})
