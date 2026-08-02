import { describe, expect, mock, test } from "bun:test"
import { fireEvent, mockNextImage, render, screen } from "@tests/utils"
import type { BagItemRow } from "./bag-drawer"
import { ProductStack } from "./product-stack"

mockNextImage()

function unit(id: string): BagItemRow {
  return {
    added_at: "2026-08-01T00:00:00Z",
    brand_name: "Apple",
    brand_slug: "apple",
    category_name: "Smartphones",
    category_slug: "smartphones",
    color: "Black Titanium",
    condition: "excellent",
    item_updated_at: "2026-08-01T00:00:00Z",
    list_price: 120000,
    msrp: 130000,
    offer_id: `ofr_${id}`,
    offer_images: null,
    offer_type: "standard",
    order_id: "ord_1",
    order_item_id: `oi_${id}`,
    price: 101499,
    product_id: "prd_1",
    product_slug: "iphone-15-pro-max",
    product_variant_id: "var_1",
    product_variant_name: "iPhone 15 Pro Max 256GB",
    product_variant_slug: "iphone-15-pro-max-256gb",
    quantity: 1,
    sku: `SKU-${id}`,
    storage: "256GB",
  }
}

const noop = () => {}

describe("ProductStack", () => {
  test("renders a single unit without carousel chrome", () => {
    render(<ProductStack items={[unit("a")]} onRemove={noop} />)

    // One unit is not a stack: no paging controls, no count badge.
    expect(screen.queryByRole("button", { name: /previous/i })).toBeNull()
    expect(screen.queryByRole("button", { name: /next/i })).toBeNull()
  })

  test("pages several units of the same offer instead of expanding", () => {
    render(
      <ProductStack
        items={[unit("a"), unit("b"), unit("c")]}
        onRemove={noop}
      />,
    )

    // A carousel, addressed by its accessible name.
    expect(
      screen.getByRole("region", { name: /3 units of iPhone 15 Pro Max/i }),
    ).toBeInTheDocument()

    // The carousel IS the view: there is nothing to expand, so nothing can
    // push the subtotal down when the shopper inspects a unit.
    expect(screen.queryByText(/show 3 units/i)).toBeNull()
    expect(screen.queryByText(/collapse/i)).toBeNull()
  })

  /**
   * Every unit is a real, simultaneously-rendered carousel item. Scroll-snap
   * keeps them all in the DOM, which is what keeps them reachable to assistive
   * tech — a view that rendered only the active unit would not be.
   */
  test("renders every unit, not just the active one", () => {
    render(
      <ProductStack
        items={[unit("a"), unit("b"), unit("c")]}
        onRemove={noop}
      />,
    )

    // All three are in the DOM (scroll-snap keeps them there), which is also
    // what keeps them reachable to assistive tech.
    expect(screen.getAllByText("iPhone 15 Pro Max 256GB")).toHaveLength(3)
  })

  test("offers the sibling picker", () => {
    render(<ProductStack items={[unit("a")]} onRemove={noop} />)
    expect(
      screen.getByRole("button", { name: /add a similar unit/i }),
    ).toBeInTheDocument()
  })

  test("removing a unit reports the order item it belongs to", () => {
    const onRemove = mock((_id: string) => {})
    render(<ProductStack items={[unit("a"), unit("b")]} onRemove={onRemove} />)

    const removes = screen.getAllByRole("button", { name: /remove/i })
    expect(removes.length).toBeGreaterThan(0)
    fireEvent.click(removes[0] as HTMLElement)

    expect(onRemove).toHaveBeenCalledWith("oi_a")
  })
})
