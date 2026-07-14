import { test, expect } from "@playwright/test"

test.describe("/deals", () => {
  test("renders successfully", async ({ page }) => {
    const response = await page.goto("/deals")
    expect(response?.ok()).toBe(true)
  })
})
