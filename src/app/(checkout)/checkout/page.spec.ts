import { test, expect } from "@playwright/test"
import {
  seedTestOrder,
  cleanupTestOrder,
  setSessionCookie,
} from "@tests/e2eUtils"

test.describe("Checkout", () => {
  let orderId: string

  test.afterEach(async () => {
    if (orderId) await cleanupTestOrder(orderId)
  })

  test("redirects to home when cart is empty", async ({ page }) => {
    await page.goto("/checkout")
    await expect(page).toHaveURL("/")
  })

  test("renders checkout form with items in cart", async ({ page }) => {
    const result = await seedTestOrder()
    orderId = result.orderId
    await page.goto("/")
    await setSessionCookie(page.context(), result.sessionId)
    await page.goto("/checkout")
    await page.waitForLoadState("networkidle")
    await expect(page.getByText(/contact information/i)).toBeVisible()
    await expect(page.getByText(/delivery address/i)).toBeVisible()
    await expect(page.getByText(/payment/i).first()).toBeVisible()
    await expect(page.getByText(/order summary/i).first()).toBeVisible()
  })

  test("can fill contact form", async ({ page }) => {
    const result = await seedTestOrder()
    orderId = result.orderId
    await page.goto("/")
    await setSessionCookie(page.context(), result.sessionId)
    await page.goto("/checkout")
    await page.waitForLoadState("networkidle")
    const emailInput = page.getByLabel(/email/i)
    const phoneInput = page.getByLabel(/phone/i)
    await emailInput.fill("test@example.com")
    await phoneInput.fill("+254712345678")
    await expect(
      page.getByRole("button", { name: /continue|delivery/i }).first(),
    ).toBeVisible()
  })
})
