import { beforeAll, describe, expect, mock, test } from "bun:test"
import { fireEvent, mockNextImage, render, screen, waitFor } from "@tests/utils"
import type { BagItemRow } from "./bag-drawer"

mockNextImage()

const addOrderItem = mock((_offerId: string) =>
  Promise.resolve({ success: true as const }),
)
let siblings: unknown[] = []
let failSiblings = false

beforeAll(async () => {
  await mock.module("@lib/actions/orders", () => ({
    getOfferSiblings: mock(() =>
      failSiblings
        ? Promise.resolve({
            success: false,
            error: "Failed to load similar units.",
          })
        : Promise.resolve({ success: true, siblings }),
    ),
    addOrderItem,
  }))
})

const { ProductStack } = await import("./product-stack")

function owned(id: string): BagItemRow {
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
    product_variant_name: "iPhone 15 Pro Max",
    product_variant_slug: "iphone-15-pro-max-256gb",
    quantity: 1,
    sku: `SKU-${id}`,
    storage: "256GB",
  }
}

function offer(id: string) {
  return {
    offer_id: `ofr_${id}`,
    condition: "good",
    price: 98000,
    deposit: null,
    storage: "256GB",
    color: "Natural Titanium",
    battery_health: 92,
    images: [],
    order_item_id: null,
  }
}

const noop = () => {}

describe("ProductStack", () => {
  test("a lone unit with nothing to add gets no carousel chrome", async () => {
    siblings = []
    render(<ProductStack items={[owned("a")]} onRemove={noop} />)

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /previous/i })).toBeNull()
    })
    expect(screen.queryByRole("button", { name: /next/i })).toBeNull()
  })

  /**
   * The point of the design: owned and available units share one track, so
   * there is no control that opens a second surface and no mode to be in.
   */
  test("owned and available units occupy a single track", async () => {
    siblings = [offer("x"), offer("y")]
    render(<ProductStack items={[owned("a"), owned("b")]} onRemove={noop} />)

    await screen.findByRole("group", {
      name: /available to add: iPhone 15 Pro Max, option 1 of 2/i,
    })

    expect(
      screen.getAllByRole("group", { name: /in your bag: iPhone/i }),
    ).toHaveLength(2)
    expect(
      screen.getAllByRole("group", { name: /available to add: iPhone/i }),
    ).toHaveLength(2)

    // Nothing to open, because there is nowhere else to go.
    expect(screen.queryByText(/add a similar unit/i)).toBeNull()
  })

  /**
   * The header carries what a bare count cannot, which is why no count badge
   * exists: the dots already report how many and which one is showing.
   */
  test("the header states the split rather than a total", async () => {
    siblings = [offer("x"), offer("y"), offer("z")]
    render(<ProductStack items={[owned("a"), owned("b")]} onRemove={noop} />)

    await screen.findByText(/3 more available/)
    expect(screen.getByText(/2 in your bag/)).toBeInTheDocument()
  })

  test("the header omits the second segment when nothing is available", async () => {
    siblings = []
    render(<ProductStack items={[owned("a"), owned("b")]} onRemove={noop} />)

    await screen.findByText(/2 in your bag/)
    expect(screen.queryByText(/more available/)).toBeNull()
  })

  /**
   * The seam has to reach someone who cannot see the card shapes, so it is
   * spoken on the dots as well as on the cards.
   */
  test("dot labels say which side of the seam they lead to", async () => {
    siblings = [offer("x")]
    render(<ProductStack items={[owned("a"), owned("b")]} onRemove={noop} />)

    await screen.findByRole("button", { name: /go to available unit 1 of 1/i })
    expect(
      screen.getByRole("button", { name: /go to unit 1 in your bag/i }),
    ).toBeInTheDocument()
  })

  test("a failed siblings fetch is logged, not swallowed", async () => {
    siblings = []
    failSiblings = true
    const warn = mock(() => {})
    const originalWarn = console.warn
    console.warn = warn
    try {
      render(<ProductStack items={[owned("a")]} onRemove={noop} />)

      await waitFor(() => {
        expect(warn).toHaveBeenCalled()
      })
    } finally {
      console.warn = originalWarn
      failSiblings = false
    }
  })

  test("removing a unit reports the order item it belongs to", async () => {
    siblings = []
    const onRemove = mock((_id: string) => {})
    render(
      <ProductStack items={[owned("a"), owned("b")]} onRemove={onRemove} />,
    )

    const removes = await screen.findAllByRole("button", { name: /remove/i })
    fireEvent.click(removes[0] as HTMLElement)

    expect(onRemove).toHaveBeenCalledWith("oi_a")
  })

  /**
   * An available card is addressed by OFFER; an owned card by ORDER ITEM. They
   * sit one swipe apart, so sending the wrong identifier is the failure this
   * pins.
   */
  test("adding an available unit sends its offer id", async () => {
    siblings = [offer("x")]
    addOrderItem.mockClear()
    render(<ProductStack items={[owned("a")]} onRemove={noop} />)

    const add = await screen.findByRole("button", {
      name: /add this iPhone 15 Pro Max to your bag for/i,
    })
    fireEvent.click(add)

    await waitFor(() => {
      expect(addOrderItem).toHaveBeenCalledWith("ofr_x")
    })
  })
})
