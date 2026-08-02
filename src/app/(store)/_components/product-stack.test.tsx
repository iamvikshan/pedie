import { describe, expect, mock, test } from "bun:test"
import { fireEvent, render, screen } from "@testing-library/react"
import type { BagItemRow } from "./bag-drawer"

/**
 * Mocks live in this one file. `mock.module` is process-global in `bun test`
 * and leaks across files, so a relative mock registered here would override the
 * real module elsewhere in the suite.
 */
const StubImage = ({ src, alt }: { src: string; alt: string }) => (
  // INTENTIONAL: a test double for next/image renders the bare element on
  // purpose — the loader and LCP optimisation are exactly what is being
  // stubbed out, so the rule does not apply to a fixture.
  // eslint-disable-next-line next/no-img-element
  <img src={src} alt={alt} />
)

void mock.module("next/image", () => ({ default: StubImage }))

const { ProductStack } = await import("./product-stack")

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

    // The expand/collapse affordance is gone: the carousel IS the view, so
    // there is nothing to expand and nothing to push the subtotal down.
    expect(screen.queryByText(/show 3 units/i)).toBeNull()
    expect(screen.queryByText(/collapse/i)).toBeNull()
  })

  /**
   * Regression: the collapsed stack used to be a `Button` wrapping the whole
   * card, with two absolutely-positioned ghost `div`s faking depth behind it.
   * The Button base carries `whitespace-nowrap`, so a long product name could
   * not wrap and overflowed the drawer, and the ghost layers mis-anchored
   * against the collapsed height and painted over the subtotal.
   *
   * Every unit is now a real, simultaneously-rendered carousel item — the
   * peeking neighbour is the stack cue, so nothing has to be faked.
   */
  test("renders every unit for real rather than faking depth", () => {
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
