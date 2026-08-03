import { describe, expect, test } from "bun:test"
import { useState } from "react"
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
   * The box, verbatim. Printing only the difference meant picking a baseline
   * and calling the rest "adds" — a story about the goods rather than a fact
   * from them. Two full lists let the shopper compare and show the whole of
   * what they get either way.
   */
  test("prints what is in the box rather than a story about it", () => {
    const { container } = render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )

    const cards = [...container.querySelectorAll('[data-slot="carousel-item"]')]
    expect(cards[0]?.textContent).toContain("Includes: Cable")
    expect(cards[1]?.textContent).toContain("Includes: Cable, Brick")
    expect(container.textContent).not.toContain("adds")
  })

  /**
   * The origin is a fact; the arrival date is not one Pedie has until the
   * shipping pipeline exists. A page that implies otherwise spends trust it
   * will have to refund.
   */
  test("says where a unit comes from, never when it lands", () => {
    const { container } = render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )

    expect(screen.getByText(/ships from abroad/i)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/once imported|days|weeks|eta/i)
  })

  /**
   * The legend prints the filter that produced the set, in its own values.
   * Describing it instead — "same condition, size and color" — is the page
   * asserting an equivalence it cannot check.
   */
  test("the legend shows the filter, not a description of it", () => {
    render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )

    expect(screen.getByText(/2 similar offers/i)).toBeInTheDocument()
    expect(
      screen.getByText(/256GB · Blue Titanium · acceptable/i),
    ).toBeInTheDocument()
  })

  /**
   * NO CARD COMPARES ITSELF TO THE OTHERS. A premium against the cheapest puts
   * a number on the pain of paying more, when the shopper needs the reason —
   * which the box contents and the origin already give. It is also the page
   * doing arithmetic the database never asked for: today a premium, tomorrow
   * "best value".
   */
  test("no card prices itself against its siblings", () => {
    const { container } = render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )

    expect(container.textContent).not.toMatch(/\+KES/)
    expect(container.textContent).not.toMatch(
      /lowest|cheapest|save|best value/i,
    )
    // The absolute prices are both there; the shopper compares them.
    expect(screen.getByText(/84,399/)).toBeInTheDocument()
    expect(screen.getByText(/89,299/)).toBeInTheDocument()
  })

  /**
   * All the money on one line. A deposit among the badges is a mono price
   * wedged between pills, and it makes the card change subject twice — cost,
   * origin, cost again.
   */
  test("the price and the deposit share the first line", () => {
    const { container } = render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )

    const preorderCard = [
      ...container.querySelectorAll('[data-slot="carousel-item"]'),
    ][1]
    const moneyRow = preorderCard?.querySelector(
      "label > div:last-of-type > div",
    )
    expect(moneyRow?.textContent).toContain("89,299")
    expect(moneyRow?.textContent).toContain("8,930")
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

  /**
   * The indicator has to say which group a dot leads to, because the seam is
   * drawn in CSS and a shopper who cannot see it gets nothing from a gap.
   * Asserted on the accessible names, not on the gap's utility class: the class
   * is how it looks today, the name is what it promises.
   */
  test("each dot says which group it leads to", () => {
    render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )
    expect(
      screen.getByRole("button", { name: /go to in stock option 1/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /go to preorder option 2/i }),
    ).toBeInTheDocument()
  })

  /**
   * Each card chooses which unit the page is about. The single Add or Remove
   * lives in the buy box, so a scrolling row never puts a spend under every
   * thumb position.
   */
  test("cards select rather than buy", () => {
    render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )

    // No spend lives in the track; the buy box owns the single Add or Remove.
    expect(screen.queryByRole("button", { name: /add to bag/i })).toBeNull()
    expect(screen.queryByRole("button", { name: /remove/i })).toBeNull()
    expect(screen.getAllByRole("radio")).toHaveLength(2)
  })

  /**
   * A CLICK HAS TO STICK, and only a stateful parent can show whether it does.
   *
   * The real page wires `onSelectOffer` to `setSelectedOffer`, so a selection
   * comes straight back down as a prop. Against a fire-and-forget mock the
   * component never sees its own effect, which is how the original two-way sync
   * shipped: keyed on "index and selection disagree", it could not tell which
   * had just moved, so a click fired once from the radio and once more from the
   * unchanged index, and the selection snapped back to the visible card.
   */
  test("selecting a card sticks when the parent holds the state", () => {
    function Harness() {
      const [selected, setSelected] = useState<Offer>(inStock)
      return (
        <>
          <output>{selected.sku}</output>
          <OfferTrack
            siblings={[inStock, preorder]}
            selectedOffer={selected}
            onSelectOffer={setSelected}
          />
        </>
      )
    }

    render(<Harness />)
    expect(screen.getByRole("status")).toHaveTextContent("in-stock")

    fireEvent.click(screen.getAllByRole("radio")[1] as HTMLElement)

    expect(screen.getByRole("status")).toHaveTextContent("preorder")
  })

  /**
   * A hidden radio is announced only through its label, so the label has to
   * carry what the card shows: the price, where the unit comes from, and what
   * makes it cost what it does.
   */
  test("the hidden radio announces what the card displays", () => {
    render(
      <OfferTrack
        siblings={[inStock, preorder]}
        selectedOffer={inStock}
        onSelectOffer={noop}
      />,
    )

    const label =
      screen.getAllByRole("radio")[1]?.getAttribute("aria-label") ?? ""
    expect(label).toContain("89,299")
    expect(label).toContain("Preorder")
    expect(label).toContain("Ships from abroad")
    expect(label).toContain("Cable, Brick")
  })
})
