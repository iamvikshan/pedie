import { expect, test } from "@playwright/test"

test("card image opens the offer shown", async ({ page }) => {
  await page.goto("/shop")
  const card = page
    .locator("article")
    .filter({
      has: page.getByRole("button", { name: "Add to Bag", exact: true }),
    })
    .first()
  const link = card.getByRole("link").first()
  const href = await link.getAttribute("href")
  if (!href) throw new Error("Card link has no destination")
  expect(href).toMatch(/\/products\/.+\?sku=.+/)
  const image = card.locator("img").first()
  await expect(image).toBeVisible()
  await image.scrollIntoViewIfNeeded()
  const bounds = await image.boundingBox()
  if (!bounds) throw new Error("Card image has no click target")
  await page.mouse.click(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  )
  await expect(page).toHaveURL(new URL(href, page.url()).href)
})

test("card action adds without following the product link", async ({
  page,
}) => {
  await page.goto("/shop")
  const card = page
    .locator("article")
    .filter({
      has: page.getByRole("button", { name: "Add to Bag", exact: true }),
    })
    .first()
  const href = await card.getByRole("link").first().getAttribute("href")
  const selected = page
    .locator("article")
    .filter({ has: page.locator(`a[href=${JSON.stringify(href)}]`) })
  const url = page.url()
  await card.getByRole("button", { name: "Add to Bag", exact: true }).click()
  await expect(
    selected.getByRole("button", { name: "In your bag", exact: true }),
  ).toBeDisabled()
  await expect(page).toHaveURL(url)
})
