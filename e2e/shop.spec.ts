import { test, expect } from "@playwright/test"

test.describe("Shop", () => {
  test("shop page loads with product grid", async ({ page }) => {
    await page.goto("/shop")
    await expect(page).toHaveTitle(/Shop/)
    await page.waitForTimeout(2000)
    await expect(
      page.getByText(/iphone|samsung|macbook|ipad/i).first(),
    ).toBeVisible()
  })

  test("category page shows products", async ({ page }) => {
    await page.goto("/shop/smartphones")
    await page.waitForTimeout(2000)
    await expect(
      page.getByText(/iphone|samsung|pixel/i).first(),
    ).toBeVisible()
  })

  test("deals page loads", async ({ page }) => {
    const response = await page.goto("/deals")
    expect(response?.ok()).toBe(true)
  })
})
