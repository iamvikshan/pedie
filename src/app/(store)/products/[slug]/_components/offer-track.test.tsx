import { describe, expect, mock, test } from "bun:test"
import { fireEvent, render, screen } from "@tests/utils"
import type { activeOfferSchema } from "@schemas/offers"
import type { z } from "@schemas/supazod"
import { OfferTrack } from "./offer-track"

type Offer = z.infer<typeof activeOfferSchema>

function offer(over: Partial<Offer> & { sku: string }): Offer {
  return {
    offer_id: `ofr_${over.sku}`,
    condition: "acceptable",
    battery_health: 79,
    list_price: 90000,
    price: 84399,
    msrp: 100000,
    inventory_level: 1,
    images: [],
    includes: ["Cable"],
    offer_type: "standard",
    deposit: null,
    cta: {
      kind: "add_to_bag",
      bag_type: "standard",
      label: "Add to Bag",
      url: null,
    },
    color: "Blue Titanium",
    storage: "256GB",
    ...over,
  }
}

const inStock = offer({ sku: "in-stock" })
const preorder = offer({
  sku: "preorder",
  offer_type: "preorder",
  price: 89299,
  deposit: 8930,
  includes: ["Cable", "Brick"],
  cta: {
    kind: "add_to_bag",
    bag_type: "preorder",
    label: "Preorder",
    url: null,
  },
})

const noop = () => {}

describe("OfferTrack", () => {
  /**
   * A configuration with one unit is not a choice. The buy box is already
   * showing it, so a track would be chrome around a decision nobody has.
   */
  test("stays out of the way when there is only one unit", () => {
    const { container } = render(
      <OfferTrack
        siblings={[inStock]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )
    expect(container.textContent).toBe("")
  })

  /**
   * Siblings match on condition, storage and colour, so the price and the
   * reason for it are the whole decision. The reason is often what is in the
   * box, and only the DIFFERENCE is worth the shopper's attention.
   */
  test("names what one unit includes that its siblings do not", () => {
    render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )

    // Both carry a Cable, so only the Brick explains the gap.
    expect(screen.getByText(/includes brick/i)).toBeInTheDocument()
    expect(screen.queryByText(/includes cable \+ brick/i)).toBeNull()
    expect(screen.queryByText(/^includes cable$/i)).toBeNull()
  })

  /**
   * The bag a unit lands in is the fact a shopper cannot afford to discover
   * after the click, so it is on the card and not only in the header they may
   * have scrolled past.
   */
  test("every card states its destination", () => {
    const { container } = render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )
    // Scoped to the cards: the group header names a destination too, and the
    // point here is that each CARD repeats it.
    const cards = [...container.querySelectorAll('[data-slot="carousel-item"]')]
    expect(cards).toHaveLength(2)
    expect(cards[0]?.textContent).toContain("In stock")
    expect(cards[1]?.textContent).toContain("Preorder")
  })

  test("the seam splits the two destinations in the indicator", () => {
    const { container } = render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )
    const dots = container.querySelectorAll(
      '[data-slot="carousel-indicator"] button',
    )
    expect(dots).toHaveLength(2)
    // The second dot opens the preorder group, so it carries the seam gap.
    expect(dots[1]?.className).toContain("ml-0.5")
  })

  /**
   * Each card chooses which unit the page is about. The single Add or Remove
   * lives in the buy box, so a scrolling row never puts a spend under every
   * thumb position.
   */
  test("cards select rather than buy", () => {
    const onSelectOffer = mock((_o: Offer) => {})
    render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={onSelectOffer}
      />,
    )

    expect(screen.queryByRole("button", { name: /add to bag/i })).toBeNull()

    const radios = screen.getAllByRole("radio")
    expect(radios).toHaveLength(2)
    fireEvent.click(radios[1] as HTMLElement)
    expect(onSelectOffer).toHaveBeenCalledWith(preorder)
  })

  /**
   * `sr-only` cannot hide a control that sizes itself — it loses the cascade
   * and keeps its box, squeezing whatever wraps it. `visuallyHidden` replaces
   * the geometry, and `pedie/no-sr-only-control` keeps it that way.
   */
  test("the radios are hidden by replacement, not by a losing class", () => {
    const { container } = render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )
    for (const radio of container.querySelectorAll('[data-slot="radio"]')) {
      expect(radio.className).toContain("absolute")
      expect(radio.className).toContain("size-px")
      expect(radio.className).not.toContain("size-4.5")
    }
  })
})
