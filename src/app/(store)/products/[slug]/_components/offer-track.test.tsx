import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { useState } from "react"
import { fireEvent, render, screen, waitFor } from "@tests/utils"
import type { activeOfferSchema } from "@schemas/offers"
import type { z } from "@schemas/supazod"

type Offer = z.infer<typeof activeOfferSchema>

/**
 * Clicking a card mutates the bag, so the actions are mocked and the store is
 * driven directly. `offerToItem` is the only place membership lives, which is
 * what lets a test say "this unit is in the bag" without inventing a second
 * source for it.
 */
const addOrderItem = mock((_offerId: string) =>
  Promise.resolve({ success: true as const }),
)
const removeOrderItem = mock((_orderItemId: string) =>
  Promise.resolve({ success: true as const }),
)

beforeAll(async () => {
  await mock.module("@lib/actions/orders", () => ({
    addOrderItem,
    removeOrderItem,
  }))
})

const { OfferTrack } = await import("./offer-track")
const { useBagContentsStore } = await import("@/store/bagContentsStore")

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

/** Six units, so the strip gives way to the in-place list. */
const many = [
  inStock,
  preorder,
  offer({ sku: "c", price: 85000 }),
  offer({ sku: "d", price: 86000 }),
  offer({ sku: "e", price: 87000 }),
  offer({ sku: "f", price: 88000 }),
]

const noop = () => {}

/** Renders with the props every case shares, so each test states only its point. */
function renderTrack(
  props: Partial<React.ComponentProps<typeof OfferTrack>> = {},
) {
  return render(
    <OfferTrack
      siblings={[inStock, preorder]}
      productName='iPhone 15 Pro'
      selectedOffer={inStock}
      onSelectOffer={noop}
      {...props}
    />,
  )
}

beforeEach(() => {
  addOrderItem.mockClear()
  removeOrderItem.mockClear()
  useBagContentsStore.getState().setContents({})
})

describe("OfferTrack", () => {
  /**
   * A configuration with one unit is not a choice. The buy box is already
   * showing it, so a track would be chrome around a decision nobody has.
   */
  test("stays out of the way when there is only one unit", () => {
    const { container } = renderTrack({ siblings: [inStock] })
    expect(container.textContent).toBe("")
  })

  /**
   * The box, verbatim. Printing only the difference meant picking a baseline
   * and calling the rest "adds" — a story about the goods rather than a fact
   * from them. Two full lists let the shopper compare and show the whole of
   * what they get either way.
   */
  test("prints what is in the box rather than a story about it", () => {
    const { container } = renderTrack()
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
    const { container } = renderTrack()
    expect(screen.getByText(/ships from abroad/i)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/once imported|days|weeks|eta/i)
  })

  /**
   * The heading prints the filter that produced the set, in its own values.
   * Describing it instead — "same condition, size and color" — is the page
   * asserting an equivalence it cannot check.
   */
  test("the heading shows the filter, not a description of it", () => {
    renderTrack()
    expect(screen.getByText(/2 similar offers/i)).toBeInTheDocument()
    expect(
      screen.getByText(/256GB · Blue Titanium · acceptable/i),
    ).toBeInTheDocument()
  })

  /**
   * NO CARD COMPARES ITSELF TO THE OTHERS. A premium against the cheapest puts
   * a number on the pain of paying more, when the shopper needs the reason —
   * which the box contents and the origin already give. It is also the page
   * doing arithmetic the database never asked for.
   */
  test("no card prices itself against its siblings", () => {
    const { container } = renderTrack()
    expect(container.textContent).not.toMatch(/\+KES/)
    expect(container.textContent).not.toMatch(
      /lowest|cheapest|save|best value/i,
    )
    expect(screen.getByText(/84,399/)).toBeInTheDocument()
    expect(screen.getByText(/89,299/)).toBeInTheDocument()
  })

  test("every card states its destination", () => {
    const { container } = renderTrack()
    const cards = [...container.querySelectorAll('[data-slot="carousel-item"]')]
    expect(cards).toHaveLength(2)
    expect(cards[0]?.textContent).toContain("In stock")
    expect(cards[1]?.textContent).toContain("Preorder")
  })

  test("each dot says which group it leads to", () => {
    renderTrack()
    expect(
      screen.getByRole("button", { name: /go to in stock option 1/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /go to preorder option 2/i }),
    ).toBeInTheDocument()
  })

  /**
   * A CLICK DOES BOTH THINGS, because they are one intent: the unit joins the
   * bag, and the page turns to face it. A shopper can only bag what they are
   * looking at, so focus follows the choice rather than competing with it.
   */
  test("clicking a card bags it and points the page at it", async () => {
    const focused: string[] = []
    renderTrack({
      onSelectOffer: o => {
        focused.push(o.sku)
      },
    })

    fireEvent.click(screen.getAllByRole("checkbox")[1] as HTMLElement)

    await waitFor(() => {
      expect(addOrderItem).toHaveBeenCalledWith("ofr_preorder")
    })
    expect(focused).toEqual(["preorder"])
  })

  /**
   * CHECKBOXES, NOT RADIOS. Wanting two units should not mean a trip to the
   * bag between them, and a surface that silently kept only the last one would
   * be lying about what the shopper is buying.
   */
  test("two units can be held at once", async () => {
    renderTrack()

    fireEvent.click(screen.getAllByRole("checkbox")[0] as HTMLElement)
    fireEvent.click(screen.getAllByRole("checkbox")[1] as HTMLElement)

    await waitFor(() => {
      expect(addOrderItem).toHaveBeenCalledTimes(2)
    })
    expect(addOrderItem).toHaveBeenNthCalledWith(1, "ofr_in-stock")
    expect(addOrderItem).toHaveBeenNthCalledWith(2, "ofr_preorder")
  })

  /**
   * The same tap undoes itself, which is what makes per-card mutation safe in a
   * scrolling row. Removal is addressed by the ORDER ITEM, addition by the
   * OFFER — getting those the wrong way round is the failure worth pinning.
   */
  test("clicking a unit already held releases it by its bag line", async () => {
    useBagContentsStore.getState().setContents({ ofr_preorder: "oi_99" })
    renderTrack()

    fireEvent.click(screen.getAllByRole("checkbox")[1] as HTMLElement)

    await waitFor(() => {
      expect(removeOrderItem).toHaveBeenCalledWith("oi_99")
    })
    expect(addOrderItem).not.toHaveBeenCalled()
  })

  /**
   * PAGING NEVER MUTATES. Focus alone toggling membership would mean a shopper
   * browsing seven units bought seven.
   */
  test("stepping through the track moves focus and buys nothing", async () => {
    const focused: string[] = []
    renderTrack({
      siblings: many,
      onSelectOffer: o => {
        focused.push(o.sku)
      },
    })

    fireEvent.click(screen.getByLabelText("Next slide"))
    fireEvent.click(screen.getByLabelText("Next slide"))

    await new Promise(resolve => {
      setTimeout(resolve, 0)
    })
    // Focus moved — so the absence of mutation below is the guard working, not
    // the paging control doing nothing at all.
    expect(focused.length).toBeGreaterThan(0)
    expect(addOrderItem).not.toHaveBeenCalled()
    expect(removeOrderItem).not.toHaveBeenCalled()
  })

  // Dearer than `inStock`, so the price sort puts it second and the index a
  // test reaches for is not decided by a tie.
  const soldOut = offer({ sku: "gone", inventory_level: 0, price: 91000 })

  /**
   * The control is a `span` with `aria-disabled`, not a native `disabled` — Base
   * UI builds it that way — so the guard is asserted where it counts: a click
   * lands on nothing.
   */
  test("a sold-out unit cannot be taken", async () => {
    renderTrack({ siblings: [inStock, soldOut] })
    const card = screen.getAllByRole("checkbox")[1] as HTMLElement
    expect(card).toHaveAttribute("aria-disabled", "true")

    fireEvent.click(card)

    await new Promise(resolve => {
      setTimeout(resolve, 0)
    })
    expect(addOrderItem).not.toHaveBeenCalled()
  })

  /**
   * But a unit already in the bag stays releasable even when its stock reads
   * zero — the shopper is holding the last one, and disabling the card would
   * strand them with it.
   */
  test("a sold-out unit already held can still be released", async () => {
    useBagContentsStore.getState().setContents({ ofr_gone: "oi_7" })
    renderTrack({ siblings: [inStock, soldOut] })
    const card = screen.getAllByRole("checkbox")[1] as HTMLElement
    expect(card).not.toHaveAttribute("aria-disabled", "true")

    fireEvent.click(card)

    await waitFor(() => {
      expect(removeOrderItem).toHaveBeenCalledWith("oi_7")
    })
  })

  /**
   * EXPANDS IN PLACE. Past five units the strip costs a tap per unit — measured
   * at seven, six pages to cross with one card visible — so the list opens
   * where it stands rather than in a popover that would take the shopper off
   * the page they were reading.
   */
  test("offers an in-place list once past five units", () => {
    renderTrack({ siblings: many })
    const expander = screen.getByRole("button", { name: /see all 6/i })
    expect(expander).toHaveAttribute("aria-expanded", "false")

    fireEvent.click(expander)

    // The carousel is gone, every card is on screen, and no dialog opened.
    expect(screen.queryByLabelText("Next slide")).toBeNull()
    expect(screen.getAllByRole("checkbox")).toHaveLength(6)
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByRole("button", { name: /show fewer/i })).toHaveAttribute(
      "aria-expanded",
      "true",
    )
  })

  test("a set that fits the strip is never given an expander", () => {
    renderTrack()
    expect(screen.queryByRole("button", { name: /see all/i })).toBeNull()
  })

  /**
   * The focus sync still has to hold: a click on a card that is not the visible
   * one must stick rather than snapping back to whatever the index says.
   */
  test("focus sticks when the parent holds the state", () => {
    function Harness() {
      const [selected, setSelected] = useState<Offer>(inStock)
      return (
        <>
          <output>{selected.sku}</output>
          <OfferTrack
            siblings={[inStock, preorder]}
            productName='iPhone 15 Pro'
            selectedOffer={selected}
            onSelectOffer={setSelected}
          />
        </>
      )
    }

    render(<Harness />)
    expect(screen.getByRole("status")).toHaveTextContent("in-stock")

    fireEvent.click(screen.getAllByRole("checkbox")[1] as HTMLElement)

    expect(screen.getByRole("status")).toHaveTextContent("preorder")
  })

  /**
   * A hidden control is announced through its label alone, so the label carries
   * what the card shows: price, deposit, origin, and contents.
   */
  test("the hidden checkbox announces what the card displays", () => {
    renderTrack()
    const label =
      screen.getAllByRole("checkbox")[1]?.getAttribute("aria-label") ?? ""
    expect(label).toContain("89,299")
    expect(label).toContain("8,930 deposit")
    expect(label).toContain("Preorder")
    expect(label).toContain("Ships from abroad")
    expect(label).toContain("Cable, Brick")
  })

  /**
   * `sr-only` cannot hide a control that sizes itself — it loses the cascade
   * and keeps its box, squeezing whatever wraps it. `visuallyHidden` replaces
   * the geometry, and `pedie/no-sr-only-control` keeps it that way.
   */
  test("the checkboxes are hidden by replacement, not by a losing class", () => {
    const { container } = renderTrack()
    for (const box of container.querySelectorAll('[data-slot="checkbox"]')) {
      expect(box.className).toContain("absolute")
      expect(box.className).toContain("size-px")
      expect(box.className).not.toContain("size-4.5")
    }
  })
})
