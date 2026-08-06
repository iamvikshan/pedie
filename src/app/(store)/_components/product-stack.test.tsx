import { beforeAll, describe, expect, mock, test } from "bun:test"
import {
  fireEvent,
  mockNextImage,
  mockNextNavigation,
  render,
  screen,
  waitFor,
} from "@tests/utils"
import type { OfferSibling, OfferSiblingGroup } from "@schemas/offers"
import type { BagItemRow } from "./bag-drawer"

mockNextImage()
// Adding a unit refreshes this tree itself now, because the action stopped
// revalidating the whole app on every caller's behalf.
mockNextNavigation()

const addOrderItem = mock((_offerId: string) =>
  Promise.resolve({ success: true as const }),
)

beforeAll(async () => {
  await mock.module("@lib/actions/orders", () => ({ addOrderItem }))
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
    sale_price: 101499,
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

function offer(id: string): OfferSibling {
  return {
    offer_id: `ofr_${id}`,
    sku: `SKU-${id}`,
    condition: "good",
    battery_health: 92,
    list_price: 110000,
    sale_price: 98000,
    msrp: 130000,
    inventory_level: 1,
    images: [],
    includes: [],
    offer_type: "standard",
    deposit: null,
    cta: {
      kind: "add_to_bag",
      bag_type: "standard",
      label: "Add to Bag",
      url: null,
    },
    color: "Natural Titanium",
    storage: "256GB",
    order_item_id: null,
  }
}

/** A unit the caller already holds, as `get_bag_siblings` annotates it. */
function claimed(id: string): OfferSibling {
  return { ...offer(id), order_item_id: `oi_${id}` }
}

/**
 * A group with nothing left over. The database caps the units and reports what
 * it dropped, so most cases have no pointer at all.
 */
function group(
  units: OfferSibling[],
  more: OfferSiblingGroup["more"] = null,
): OfferSiblingGroup {
  return { units, remaining: more ? 1 : 0, more }
}

const MORE = { product_slug: "iphone-15-pro-max", sku: "SKU-far" }

const noop = () => {}

describe("ProductStack", () => {
  test("a lone unit with nothing to add gets no carousel chrome", () => {
    render(
      <ProductStack
        items={[owned("a")]}
        group={group([claimed("a")])}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    expect(screen.queryByRole("button", { name: /previous/i })).toBeNull()
    expect(screen.queryByRole("button", { name: /next/i })).toBeNull()
  })

  /**
   * The point of the design: owned and available units share one track, so
   * there is no control that opens a second surface and no mode to be in.
   */
  test("owned and available units occupy a single track", () => {
    render(
      <ProductStack
        items={[owned("a"), owned("b")]}
        group={group([claimed("a"), claimed("b"), offer("x"), offer("y")])}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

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
   * Units the shopper already holds arrive in the same payload, annotated with
   * their `order_item_id`. They are rendered from the bag view instead, which
   * carries the price actually being charged, so the available segment must
   * take only the unclaimed rows or every owned unit would appear twice.
   */
  test("claimed units never reach the available segment", () => {
    render(
      <ProductStack
        items={[owned("a")]}
        group={group([claimed("a"), claimed("b"), offer("x")])}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    expect(
      screen.getAllByRole("group", { name: /available to add: iPhone/i }),
    ).toHaveLength(1)
    expect(screen.getByText(/1 more available/)).toBeInTheDocument()
  })

  /**
   * The header carries what a bare count cannot, which is why no count badge
   * exists: the dots already report how many and which one is showing.
   */
  test("the header states the split rather than a total", () => {
    render(
      <ProductStack
        items={[owned("a"), owned("b")]}
        group={group([offer("x"), offer("y"), offer("z")])}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    expect(screen.getByText(/3 more available/)).toBeInTheDocument()
    expect(screen.getByText(/2 in your bag/)).toBeInTheDocument()
  })

  test("the header omits the second segment when nothing is available", () => {
    render(
      <ProductStack
        items={[owned("a"), owned("b")]}
        group={group([claimed("a"), claimed("b")])}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    expect(screen.getByText(/2 in your bag/)).toBeInTheDocument()
    expect(screen.queryByText(/more available/)).toBeNull()
  })

  /**
   * The seam has to reach someone who cannot see the card shapes, so it is
   * spoken on the dots as well as on the cards.
   */
  test("dot labels say which side of the seam they lead to", () => {
    render(
      <ProductStack
        items={[owned("a"), owned("b")]}
        group={group([offer("x")])}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    expect(
      screen.getByRole("button", { name: /go to available unit 1 of 1/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /go to unit 1 in your bag/i }),
    ).toBeInTheDocument()
  })

  test("removing a unit reports the order item it belongs to", () => {
    const onRemove = mock((_id: string) => {})
    render(
      <ProductStack
        items={[owned("a"), owned("b")]}
        group={group([claimed("a"), claimed("b")])}
        acceptsAdditions
        onRemove={onRemove}
        onClose={noop}
      />,
    )

    const removes = screen.getAllByRole("button", { name: /remove/i })
    fireEvent.click(removes[0] as HTMLElement)

    expect(onRemove).toHaveBeenCalledWith("oi_a")
  })

  /**
   * A bag frozen for payment cannot take units. `get_or_create_bag` returns the
   * caller's `payment_due` order of that bag type ahead of any other, so the
   * add resolves to the frozen bag itself and `add_to_bag` raises `Order is not
   * a bag`. An Add control here could only ever fail.
   */
  test("a bag awaiting payment offers no additions", () => {
    render(
      <ProductStack
        items={[owned("a")]}
        group={group([claimed("a"), offer("x"), offer("y")])}
        acceptsAdditions={false}
        onRemove={noop}
        onClose={noop}
      />,
    )

    expect(screen.queryByRole("button", { name: /add this/i })).toBeNull()
    expect(screen.queryByText(/more available/)).toBeNull()
  })

  /**
   * An available card is addressed by OFFER; an owned card by ORDER ITEM. They
   * sit one swipe apart, so sending the wrong identifier is the failure this
   * pins.
   */
  test("adding an available unit sends its offer id", async () => {
    addOrderItem.mockClear()
    render(
      <ProductStack
        items={[owned("a")]}
        group={group([offer("x")])}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    fireEvent.click(
      screen.getByRole("button", {
        name: /add this iPhone 15 Pro Max to your bag for/i,
      }),
    )

    await waitFor(() => {
      expect(addOrderItem).toHaveBeenCalledWith("ofr_x")
    })
  })

  /**
   * PAST THE CAP THE BAG STOPS AND POINTS. A drawer this narrow browsing twenty
   * units is a product page done badly, so the last slide hands the shopper to
   * the page that exists for comparing.
   */
  test("the last slide leads to the product page when units were left out", () => {
    render(
      <ProductStack
        items={[owned("a")]}
        group={group([claimed("a"), offer("x")], MORE)}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    const link = screen.getByRole("link", { name: /see all options/i })
    expect(link).toHaveAttribute(
      "href",
      "/products/iphone-15-pro-max?sku=SKU-far",
    )
  })

  /**
   * It QUOTES NO COUNT. The bag's group spans the whole product while the PDP's
   * own stack is one exact configuration, so a number promised here is a number
   * the destination cannot honour.
   */
  test("the pointer promises no number", () => {
    const { container } = render(
      <ProductStack
        items={[owned("a")]}
        group={group([claimed("a"), offer("x")], MORE)}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    const link = screen.getByRole("link", { name: /see all options/i })
    expect(link.textContent).not.toMatch(/\d/)
    expect(container.textContent).not.toMatch(/\d+ more options|\+\d+/)
  })

  /**
   * The pointer is a slide but not a unit. Counting it as one made the final
   * dot announce "available unit 4 of 3" — a promise of a unit that is not
   * there, to the one shopper who cannot see that it is a link.
   */
  test("the pointer's dot does not pass itself off as a unit", () => {
    render(
      <ProductStack
        items={[owned("a")]}
        group={group([claimed("a"), offer("x")], MORE)}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    expect(
      screen.getByRole("button", { name: /go to all options/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /available unit 2 of 1/i }),
    ).toBeNull()
  })

  /** Nothing was left out, so there is nowhere else to send them. */
  test("no pointer when the group is complete", () => {
    render(
      <ProductStack
        items={[owned("a")]}
        group={group([claimed("a"), offer("x")])}
        acceptsAdditions
        onRemove={noop}
        onClose={noop}
      />,
    )

    expect(screen.queryByRole("link", { name: /see all options/i })).toBeNull()
  })

  /** Following it leaves the drawer, so the drawer closes behind them. */
  test("following the pointer closes the drawer", () => {
    const onClose = mock(() => {})
    render(
      <ProductStack
        items={[owned("a")]}
        group={group([claimed("a"), offer("x")], MORE)}
        acceptsAdditions
        onRemove={noop}
        onClose={onClose}
      />,
    )

    fireEvent.click(screen.getByRole("link", { name: /see all options/i }))

    expect(onClose).toHaveBeenCalled()
  })

  /**
   * A frozen bag shows no available units, but the pointer is a LINK, not an
   * add — browsing is still open to them.
   */
  test("a frozen bag still points to the product page", () => {
    render(
      <ProductStack
        items={[owned("a")]}
        group={group([claimed("a"), offer("x")], MORE)}
        acceptsAdditions={false}
        onRemove={noop}
        onClose={noop}
      />,
    )

    expect(
      screen.getByRole("link", { name: /see all options/i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /add this/i })).toBeNull()
  })
})
