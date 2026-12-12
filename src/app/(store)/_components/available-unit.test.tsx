import { describe, expect, mock, test } from "bun:test"
import { fireEvent, mockNextImage, render, screen } from "@tests/utils"
import type { OfferSibling } from "@schemas/offers"
import { AvailableUnit } from "./available-unit"

mockNextImage()

function sibling(id: string): OfferSibling {
  return {
    offer_id: `ofr_${id}`,
    sku: `SKU-${id}`,
    condition: "good",
    battery_health: 92,
    list_price: 110000,
    sale_price: 98000,
    msrp: 130000,
    inventory_level: 2,
    images: ["products/offer.webp"],
    includes: ["Charger", "Cable"],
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
    // Not in the caller's bag — this card only ever renders the free side.
    order_item_id: null,
  }
}

describe("AvailableUnit", () => {
  test("reports the offer id when Add is pressed", () => {
    const onAdd = mock((_offerId: string) => {})
    render(
      <AvailableUnit
        unit={sibling("x")}
        productName='iPhone 15 Pro Max'
        onAdd={onAdd}
        isAdding={false}
      />,
    )

    fireEvent.click(
      screen.getByRole("button", {
        name: /add this iPhone 15 Pro Max to your bag for KES 98,000/i,
      }),
    )
    expect(onAdd).toHaveBeenCalledWith("ofr_x")
  })

  test("holds the Add button disabled while the add is in flight", () => {
    render(
      <AvailableUnit
        unit={sibling("x")}
        productName='iPhone 15 Pro Max'
        onAdd={() => undefined}
        isAdding
      />,
    )

    expect(
      screen.getByRole("button", { name: /add this iPhone 15 Pro Max/i }),
    ).toBeDisabled()
  })

  test("shows the asking price and the variant line", () => {
    render(
      <AvailableUnit
        unit={sibling("x")}
        productName='iPhone 15 Pro Max'
        onAdd={() => undefined}
        isAdding={false}
      />,
    )

    expect(screen.getByText("KES 98,000")).toBeInTheDocument()
    expect(screen.getByText("256GB • Natural Titanium")).toBeInTheDocument()
  })

  test("renders a placeholder instead of the photo when the unit has no image", () => {
    const { container } = render(
      <AvailableUnit
        unit={{ ...sibling("x"), images: [] }}
        productName='iPhone 15 Pro Max'
        onAdd={() => undefined}
        isAdding={false}
      />,
    )

    expect(container.querySelector("img")).toBeNull()
  })
})
