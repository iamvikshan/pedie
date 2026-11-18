import { describe, expect, mock, test } from "bun:test"
import { getAllStorefrontProductSlugs } from "./offers"

describe("sitemap product projection", () => {
  test("accepts the selected slug without requiring product_id", async () => {
    const select = mock(() =>
      Promise.resolve({
        data: [{ product_slug: "phone" }, { product_slug: null }],
        error: null,
      }),
    )
    const client = { from: mock(() => ({ select })) }
    const result = await getAllStorefrontProductSlugs(
      client as unknown as Parameters<typeof getAllStorefrontProductSlugs>[0],
    )
    expect(result).toEqual([{ product_slug: "phone" }])
    expect(select).toHaveBeenCalledWith("product_slug")
  })
})
