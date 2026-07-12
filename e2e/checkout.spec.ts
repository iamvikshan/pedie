import { test, expect } from "@playwright/test"
import { seedTestOrder, setSessionCookie } from "./test-utils"

test.describe("Checkout", () => {
  test("redirects to home when cart is empty", async ({ page }) => {
    await page.goto("/checkout")
    await expect(page).toHaveURL("/")
  })

  test("renders checkout form with items in cart", async ({ page }) => {
    const { sessionId } = await seedTestOrder()

    await page.goto("/")
    await setSessionCookie(page, sessionId)
    await page.goto("/checkout")
    await page.waitForTimeout(2000)

    await expect(page.getByText(/contact information/i)).toBeVisible()
    await expect(page.getByText(/delivery address/i)).toBeVisible()
    await expect(page.getByText(/payment/i).first()).toBeVisible()
    await expect(
      page.getByText(/order summary|subtotal/i).first(),
    ).toBeVisible()
  })

  test("can fill contact form", async ({ page }) => {
    const { sessionId } = await seedTestOrder()

    await page.goto("/")
    await setSessionCookie(page, sessionId)
    await page.goto("/checkout")
    await page.waitForTimeout(2000)

    const emailInput = page.getByLabel(/email/i)
    const phoneInput = page.getByLabel(/phone/i)
    await emailInput.fill("test@example.com")
    await phoneInput.fill("+254712345678")
    await expect(
      page.getByRole("button", { name: /continue|next|proceed/i }).first(),
    ).toBeVisible()
  })
})
