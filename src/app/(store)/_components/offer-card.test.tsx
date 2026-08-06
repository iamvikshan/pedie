import { beforeAll, describe, expect, mock, test } from "bun:test"
import { render, screen } from "@testing-library/react"
import type { PublicVwOfferCardsRow } from "@schemas/supazod"

/**
 * `next/image` validates its src against `remotePatterns`, which it reads from a
 * Next runtime this test does not boot — so a perfectly valid CDN URL throws
 * "Invalid URL" here. `stuff.pedie.tech` IS configured; the limitation is the
 * harness, not the component. Stubbing it keeps the unit under test the CARD.
 */
beforeAll(async () => {
  await mock.module("next/image", () => ({
    default: ({ alt, src }: { alt: string; src: string }) => (
      <img alt={alt} src={src} />
    ),
  }))
})

const { OfferCard } = await import("./offer-card")

function card(
  patch: Partial<PublicVwOfferCardsRow> = {},
): PublicVwOfferCardsRow {
  return {
    product_id: "11111111-1111-4111-8111-111111111111",
    product_name: "iPhone 15 Pro",
    product_slug: "iphone-15-pro",
    brand_name: "Apple",
    brand_slug: "apple",
    category_name: "Phones",
    category_slug: "phones",
    offer_type: "standard",
    offer_id: "22222222-2222-4222-8222-222222222222",
    sku: "sku-1",
    condition_grade: "excellent",
    storage: "256GB",
    color: "Blue",
    image_url: "https://stuff.pedie.tech/a.webp",
    sale_price: 80499,
    list_price: 86999,
    discount_pct: 7,
    msrp: 99999,
    market_saving_pct: 19,
    quantity: 3,
    source: null,
    source_url: null,
    offer_created_at: "2026-01-01T00:00:00+00:00",
    offer_count: 4,
    price_min: 80499,
    price_max: 91000,
    is_representative: true,
    badge_kind: null,
    badge_text: null,
    badge_label: null,
    ...patch,
  } as PublicVwOfferCardsRow
}

/**
 * THE POINT OF THE WHOLE REGROUP. The grid is keyed (product, offer_type), so a
 * shopper sees the same handset four times at four prices. If the card does not
 * say WHY, that is worse than the single product card it replaced — it promises
 * a distinction it never explains.
 */
describe("the action states the offer type", () => {
  test("standard offers add to the bag", () => {
    render(<OfferCard offer={card({ offer_type: "standard" })} />)
    expect(screen.getByRole("button", { name: /add to bag/i })).toBeDefined()
  })

  test("preorder offers say preorder, not add to bag", () => {
    render(<OfferCard offer={card({ offer_type: "preorder" })} />)
    expect(screen.getByRole("button", { name: /preorder/i })).toBeDefined()
    expect(screen.queryByRole("button", { name: /add to bag/i })).toBeNull()
  })

  test("an affiliate offer names the retailer it leaves for", () => {
    render(
      <OfferCard
        offer={card({
          offer_type: "affiliate",
          source: "Jumia",
          source_url: "https://jumia.co.ke/x",
        })}
      />,
    )
    expect(screen.getByText(/get it on jumia/i)).toBeDefined()
  })

  test("an offsite offer offers WhatsApp", () => {
    render(<OfferCard offer={card({ offer_type: "offsite" })} />)
    expect(screen.getByText(/order on whatsapp/i)).toBeDefined()
  })
})

describe("the badge", () => {
  /** Collection first: an offer that earned a badge shows it off. */
  test("prefers the collection badge the database composed", () => {
    render(
      <OfferCard
        offer={card({ badge_kind: "sale", badge_label: "-7% flash sale" })}
      />,
    )
    expect(screen.getByText("-7% flash sale")).toBeDefined()
    expect(screen.queryByText("excellent")).toBeNull()
  })

  /** Otherwise the grade — never both, and never a list. */
  test("falls back to the condition grade", () => {
    render(<OfferCard offer={card({ badge_kind: null, badge_label: null })} />)
    expect(screen.getByText("excellent")).toBeDefined()
  })
})

describe("price", () => {
  /**
   * `discount_pct` is the guard. When the selling price rises above list — the
   * high-demand case — nothing is struck, because there is no discount to show
   * and a struck lower number would read as a price increase.
   */
  test("strikes the list price only when there is a discount", () => {
    const { container } = render(<OfferCard offer={card()} />)
    expect(container.querySelector(".line-through")).not.toBeNull()

    const { container: noDiscount } = render(
      <OfferCard offer={card({ discount_pct: null, list_price: 80499 })} />,
    )
    expect(noDiscount.querySelector(".line-through")).toBeNull()
  })
})

describe("availability", () => {
  test("stock is reported only for standard offers", () => {
    render(<OfferCard offer={card({ offer_type: "standard", quantity: 3 })} />)
    expect(screen.getByText(/3 in stock/i)).toBeDefined()
  })

  /** A preorder has no stock to run out of, so it must not claim a count. */
  test("a preorder does not report stock", () => {
    render(<OfferCard offer={card({ offer_type: "preorder", quantity: 0 })} />)
    expect(screen.queryByText(/in stock/i)).toBeNull()
  })

  /**
   * The line is omitted where the action already says it. A paragraph reading
   * "order on WhatsApp" above a button reading "Order on WhatsApp" is chrome —
   * and writing this test is what surfaced that the first version had exactly
   * that duplication.
   */
  test("says nothing where the action already says it", () => {
    render(<OfferCard offer={card({ offer_type: "offsite" })} />)
    expect(screen.getAllByText(/order on whatsapp/i)).toHaveLength(1)
  })
})
