import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { useState } from "react"
import { fireEvent, render, screen } from "@tests/utils"
import type { activeOfferSchema } from "@schemas/offers"
import type { z } from "@schemas/supazod"

type Offer = z.infer<typeof activeOfferSchema>

/**
 * Mocked so the suite can PROVE they are never called. This surface navigates;
 * it does not shop. An earlier pass wired every card to the bag and it took a
 * production bug to notice.
 */
const addOrderItem = mock(() => Promise.resolve({ success: true as const }))
const removeOrderItem = mock(() => Promise.resolve({ success: true as const }))

beforeAll(async () => {
  await mock.module("@lib/actions/orders", () => ({
    addOrderItem,
    removeOrderItem,
  }))
})

const { OfferStack } = await import("./offer-stack")
const { useBagContentsStore } = await import("@/store/bagContentsStore")

function offer(over: Partial<Offer> & { sku: string }): Offer {
  return {
    offer_id: `ofr_${over.sku}`,
    condition: "acceptable",
    battery_health: 79,
    list_price: 90000,
    sale_price: 84399,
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

const inStock = offer({ sku: "in-stock", sale_price: 80499 })
const preorder = offer({
  sku: "preorder",
  offer_type: "preorder",
  sale_price: 89299,
  deposit: 8930,
  includes: ["Cable", "Brick"],
  cta: {
    kind: "add_to_bag",
    bag_type: "preorder",
    label: "Preorder",
    url: null,
  },
})

/** Sold through the retailer's own page — bagless, but emphatically sellable. */
const affiliate = offer({
  sku: "affiliate",
  offer_type: "affiliate",
  sale_price: 78000,
  cta: {
    kind: "external",
    bag_type: null,
    label: "Get it on Jumia",
    url: "https://jumia.co.ke/x",
  },
})

/** Seven, matching the seeded ladder, so paging is exercised at 4 + 3. */
const seven = [
  inStock,
  offer({ sku: "b", sale_price: 81000 }),
  offer({ sku: "c", sale_price: 82000 }),
  offer({ sku: "d", sale_price: 83000 }),
  offer({ sku: "e", sale_price: 84000 }),
  offer({ sku: "f", sale_price: 85000 }),
  preorder,
]

const noop = () => {}

function renderStack(
  props: Partial<React.ComponentProps<typeof OfferStack>> = {},
) {
  return render(
    <OfferStack
      siblings={[inStock, preorder]}
      selectedOffer={inStock}
      onSelectOffer={noop}
      {...props}
    />,
  )
}

/** Opens the accordion, which is where the choices live. */
function expand() {
  fireEvent.click(screen.getByRole("button", { expanded: false }))
}

/**
 * Clicks the CARD, which is what a shopper touches. The control itself is
 * replaced-hidden inside the label, and clicking it directly fires the label's
 * forwarding too — a jsdom artifact, not something a pointer can do.
 */
function pick(index: number) {
  const control = screen.getAllByRole("radio")[index]
  const card = control?.closest("label")
  if (!card) throw new Error(`no card at index ${index.toString()}`)
  fireEvent.click(card)
}

beforeEach(() => {
  addOrderItem.mockClear()
  removeOrderItem.mockClear()
  useBagContentsStore.getState().setContents({})
})

describe("OfferStack", () => {
  test("stays out of the way when there is only one unit", () => {
    const { container } = renderStack({ siblings: [inStock] })
    expect(container.textContent).toBe("")
  })

  /**
   * THE WHOLE POINT OF THE REWORK. This surface answers "which unit is this
   * page about". The bag is reached through the buy box CTA, which the database
   * already resolves per offer type. Two CTAs for one offer is one too many,
   * and the second one was dumber than the first.
   */
  test("nothing here ever touches the bag", () => {
    renderStack({ siblings: seven })
    expand()

    for (const row of screen.getAllByRole("radio")) fireEvent.click(row)
    fireEvent.click(screen.getByRole("button", { name: /page 2/i }))
    for (const row of screen.getAllByRole("radio")) fireEvent.click(row)

    expect(addOrderItem).not.toHaveBeenCalled()
    expect(removeOrderItem).not.toHaveBeenCalled()
  })

  /**
   * A click means one thing: point the page at this unit. The PDP then tells
   * its tale and shows its CTA.
   */
  test("clicking a unit focuses it and only that", () => {
    const focused: string[] = []
    renderStack({
      siblings: seven,
      onSelectOffer: o => {
        focused.push(o.sku)
      },
    })
    expand()

    pick(2)

    expect(focused).toEqual(["c"])
  })

  /**
   * AN AFFILIATE UNIT IS SELLABLE — through the retailer's page, via the CTA
   * the DB hands the buy box. Locking it because it cannot enter a bag would
   * make it unreachable, and an offer nobody can reach is an offer nobody buys.
   */
  test("a unit that cannot be bagged is still selectable", () => {
    const focused: string[] = []
    renderStack({
      siblings: [inStock, affiliate],
      onSelectOffer: o => {
        focused.push(o.sku)
      },
    })
    expand()

    const rows = screen.getAllByRole("radio")
    expect(rows.every(r => !r.hasAttribute("disabled"))).toBe(true)

    pick(1)
    expect(focused).toEqual(["affiliate"])
  })

  test("every offer type states where it comes from", () => {
    renderStack({ siblings: [inStock, preorder, affiliate] })
    expand()
    expect(screen.getAllByText(/ready to ship/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/ships from abroad/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/sold on their site/i).length).toBeGreaterThan(0)
  })

  test("says where a unit comes from, never when it lands", () => {
    const { container } = renderStack()
    expect(container.textContent).not.toMatch(/once imported|days|weeks|eta/i)
  })

  /** Single select, because only one offer can be the one on display. */
  test("exactly one unit reads as chosen", () => {
    renderStack({ siblings: seven, selectedOffer: seven[2] })
    expand()
    const checked = screen
      .getAllByRole("radio")
      .filter(r => r.getAttribute("aria-checked") === "true")
    expect(checked).toHaveLength(1)
  })

  /**
   * `sr-only` cannot hide a control that sizes itself: it and the primitive's
   * own `size-4.5` are utilities of equal specificity, so emission order decides
   * and the primitive wins — the control stays in flow at full size, invisible
   * but eating the card's layout. `visuallyHidden` REPLACES the geometry, and
   * `pedie/no-sr-only-control` is what keeps it that way.
   */
  test("the controls are hidden by replacement, not by a losing class", () => {
    const { container } = renderStack({ siblings: seven })
    expand()
    const controls = container.querySelectorAll('[data-slot="radio"]')
    expect(controls.length).toBeGreaterThan(0)
    for (const control of controls) {
      expect(control.className).toContain("absolute")
      expect(control.className).toContain("size-px")
      expect(control.className).not.toContain("size-4.5")
    }
  })

  /**
   * Seven splits 4 + 3, not 5 + 2, so the second page is the other half rather
   * than the leftovers.
   */
  test("pages a long set evenly", () => {
    renderStack({ siblings: seven, selectedOffer: inStock })
    expand()
    expect(screen.getAllByRole("radio")).toHaveLength(4)

    fireEvent.click(screen.getByRole("button", { name: /page 2/i }))
    expect(screen.getAllByRole("radio")).toHaveLength(3)
  })

  /**
   * Picking a different condition or colour chip swaps the whole sibling set.
   * Open on page two, the new offer is usually index 0 — so the list showed a
   * page with nothing chosen on it while the buy box already displayed the new
   * unit. Nothing threw; the surface just disagreed with itself.
   */
  test("the page follows the selection when the set changes underneath", () => {
    // Also seven, so page two still EXISTS after the swap — otherwise the
    // clamp in `pageBounds` would rescue the test and prove nothing.
    const other = Array.from({ length: 7 }, (_, i) =>
      offer({ sku: `x${i.toString()}`, sale_price: 60000 + i * 1000 }),
    )
    const { rerender } = renderStack({
      siblings: seven,
      selectedOffer: inStock,
    })
    expand()

    fireEvent.click(screen.getByRole("button", { name: /page 2/i }))
    expect(screen.getAllByRole("radio")).toHaveLength(3)

    rerender(
      <OfferStack
        siblings={other}
        selectedOffer={other[0]}
        onSelectOffer={noop}
      />,
    )

    // Back on page one, which is where the chosen unit is, and it reads chosen.
    const rows = screen.getAllByRole("radio")
    expect(rows).toHaveLength(4)
    expect(
      rows.filter(r => r.getAttribute("aria-checked") === "true"),
    ).toHaveLength(1)
  })

  /**
   * The closed trigger's content is two entire cards. Left unnamed, the control
   * announces both card descriptions end to end — every price, badge and
   * battery figure — as the name of a button whose whole job is "open this".
   */
  test("the trigger announces itself in one line", () => {
    renderStack({ siblings: seven })
    const trigger = screen.getByRole("button", { expanded: false })
    expect(trigger).toHaveAttribute("aria-label", "Show all 7 similar offers")

    fireEvent.click(trigger)

    expect(screen.getByRole("button", { expanded: true })).toHaveAttribute(
      "aria-label",
      "Show fewer offers",
    )
  })

  test("a set that fits on one page gets no pager", () => {
    renderStack({ siblings: [inStock, preorder] })
    expand()
    expect(screen.queryByRole("button", { name: /page 2/i })).toBeNull()
  })

  /**
   * Opening on page one when their unit sits on page two would make the shopper
   * hunt for the thing they were already looking at.
   */
  test("opens on the page holding the focused unit", () => {
    renderStack({ siblings: seven, selectedOffer: seven[5] })
    expand()
    expect(screen.getByRole("button", { name: /page 2/i })).toHaveAttribute(
      "aria-current",
      "page",
    )
    // Page two is options 5–7, and the focused unit is among them.
    const labels = screen
      .getAllByRole("radio")
      .map(r => r.getAttribute("aria-label") ?? "")
    expect(labels).toHaveLength(3)
    expect(labels.some(l => l.includes("85,000"))).toBe(true)
    expect(labels.every(l => /option [567] of 7/.test(l))).toBe(true)
  })

  /**
   * Price order is the DB's. Re-ranking bagged units to the top would hide the
   * cheapest below the fold and make the list mean something different for
   * every shopper — the badge is enough, and the bag holds the totals.
   */
  test("a bagged unit is badged, not promoted", () => {
    useBagContentsStore.getState().setContents({ ofr_f: "oi_1" })
    renderStack({ siblings: seven, selectedOffer: inStock })
    expand()

    // Still on page one, in price order — the bagged unit has not jumped.
    const labels = screen
      .getAllByRole("radio")
      .map(r => r.getAttribute("aria-label") ?? "")
    expect(labels[0]).toContain("80,499")
    expect(labels.some(l => l.includes("85,000"))).toBe(false)

    fireEvent.click(screen.getByRole("button", { name: /page 2/i }))
    expect(screen.getAllByText(/in your bag/i).length).toBe(1)
  })

  /** The heading prints the filter, rather than describing it. */
  test("the heading shows the filter values", () => {
    renderStack()
    expect(screen.getByText(/2 similar offers/i)).toBeInTheDocument()
    expect(
      screen.getByText(/256GB · Blue Titanium · acceptable/i),
    ).toBeInTheDocument()
  })

  test("no unit prices itself against the others", () => {
    const { container } = renderStack({ siblings: seven })
    expand()
    expect(container.textContent).not.toMatch(/\+KES/)
    expect(container.textContent).not.toMatch(
      /lowest|cheapest|save|best value/i,
    )
  })

  test("prints the box verbatim", () => {
    renderStack()
    expand()
    expect(
      screen.getAllByText(/Includes: Cable, Brick/).length,
    ).toBeGreaterThan(0)
  })

  /**
   * The peek is the entry point, so it has to be a REAL offer — a decorative
   * shadow would be the page implying depth it does not have.
   */
  test("a real second offer shows beneath the top card before expanding", () => {
    const { container } = renderStack({
      siblings: seven,
      selectedOffer: inStock,
    })
    const trigger = screen.getByRole("button", { expanded: false })
    // The top card's price and the next one's, both legible, unexpanded.
    expect(trigger.textContent).toContain("80,499")
    expect(trigger.textContent).toContain("81,000")
    expect(trigger.textContent).toContain("6 more")
    expect(container.querySelectorAll('[role="radio"]')).toHaveLength(0)
  })

  test("the focused unit stays focused when the parent owns the state", () => {
    function Harness() {
      const [sel, setSel] = useState<Offer>(inStock)
      return (
        <>
          <output>{sel.sku}</output>
          <OfferStack
            siblings={seven}
            selectedOffer={sel}
            onSelectOffer={setSel}
          />
        </>
      )
    }
    render(<Harness />)
    expand()

    pick(3)

    expect(screen.getByRole("status")).toHaveTextContent("d")
  })
})
