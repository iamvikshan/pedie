import { test, expect } from "@playwright/test"

test.describe("Home Page", () => {
  test("renders with correct title", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveTitle(/Pedie/)
  })

  test("navigation links work", async ({ page }) => {
    await page.goto("/")
    const shopLink = page.getByRole("link", { name: "Shop All" }).first()
    await shopLink.click()
    await expect(page).toHaveURL(/\/shop$/)
  })

  test("renders trust badges", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByText(/warranty/i).first()).toBeVisible()
  })

  test("renders footer with sections", async ({ page }) => {
    await page.goto("/")
    const footer = page.getByRole("contentinfo")
    await expect(footer).toBeVisible()
    await expect(
      footer.getByRole("heading", { name: /about pedie/i }),
    ).toBeVisible()
  })
})
