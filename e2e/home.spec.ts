import { test, expect } from "@playwright/test"

test.describe("Homepage", () => {
  test("loads with correct title", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveTitle(/Pedie/)
  })

  test("renders header with navigation", async ({ page }) => {
    await page.goto("/")
    await expect(
      page.getByRole("link", { name: "Deals" }).first(),
    ).toBeVisible()
    await expect(page.getByText("Shop All")).toBeVisible()
  })

  test("renders trust badges", async ({ page }) => {
    await page.goto("/")
    await expect(
      page.getByText(/guarantee|warranty|secure|quality/i).first(),
    ).toBeVisible()
  })

  test("renders footer with all link groups", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("contentinfo")).toBeVisible()
    await expect(
      page.getByRole("heading", { name: /About Pedie/i }),
    ).toBeVisible()
    await expect(page.getByText("Shop")).toBeVisible()
    await expect(page.getByText("Help")).toBeVisible()
    await expect(page.getByText("Policies")).toBeVisible()
  })

  test("navigation to shop works", async ({ page }) => {
    await page.goto("/")
    await page.getByText("Shop All").click()
    await expect(page).toHaveURL(/\/shop$/)
  })

  test("loads without console errors", async ({ page }) => {
    const errors: string[] = []
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text())
    })
    await page.goto("/")
    await page.waitForTimeout(2000)
    expect(errors).toHaveLength(0)
  })
})
