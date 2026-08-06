import { beforeAll, describe, expect, mock, test } from "bun:test"
import { render, screen } from "@testing-library/react"
import type { PublicVwOfferCardsRow } from "@schemas/supazod"

beforeAll(async () => {
  // See offer-card.test.tsx: next/image validates against a Next runtime this
  // harness does not boot.
  await mock.module("next/image", () => ({
    default: ({ alt, src }: { alt: string; src: string }) => (
      <img alt={alt} src={src} />
    ),
  }))
})

const { CollectionRail } = await import("./collection-rail")

function offer(id: string): PublicVwOfferCardsRow {
  return {
    product_id: `p-${id}`,
    product_name: "iPhone 15 Pro",
    product_slug: "iphone-15-pro",
    brand_name: "Apple",
    brand_slug: "apple",
    category_name: null,
    category_slug: null,
    offer_type: "standard",
    offer_id: id,
    sku: `sku-${id}`,
    condition_grade: "good",
    storage: "256GB",
    color: "Blue",
    image_url: "https://stuff.pedie.tech/a.webp",
    sale_price: 80499,
    list_price: 80499,
    discount_pct: null,
    msrp: null,
    market_saving_pct: null,
    quantity: 2,
    source: null,
    source_url: null,
    offer_created_at: "2026-01-01T00:00:00+00:00",
    offer_count: 1,
    price_min: 80499,
    price_max: 80499,
    is_representative: true,
    badge_kind: null,
    badge_text: null,
    badge_label: null,
  } as PublicVwOfferCardsRow
}

const base = {
  slug: "hot-deals",
  title: "Hot Deals",
  offers: [offer("a"), offer("b")],
  shownCount: 2,
  totalCount: 2,
}

/**
 * ONE SHELL, TWO MOCKED VARIANTS. These assert that the curated rail and the
 * timed rail really are the same component under different props — if either
 * grew its own branch, adding a collection would stop being a database row.
 */
describe("CollectionRail", () => {
  test("renders a card per offer and a link to the collection", () => {
    render(<CollectionRail {...base} />)
    expect(screen.getAllByRole("article")).toHaveLength(2)
    expect(
      screen.getByRole("link", { name: /see all/i }).getAttribute("href"),
    ).toBe("/shop/collection/hot-deals")
  })

  /**
   * The counter is assembled from two NUMBERS. The view deliberately does not
   * emit a sentence, because grammar does not survive translation.
   */
  test("shows the counter only when the rail is capped", () => {
    render(<CollectionRail {...base} shownCount={5} totalCount={24} />)
    expect(screen.getByText("5 of 24")).toBeDefined()
  })

  test("hides the counter when nothing is hidden", () => {
    render(<CollectionRail {...base} />)
    expect(screen.queryByText(/of 2/)).toBeNull()
  })

  /** A countdown appears only when there is a real deadline behind it. */
  test("renders no timer without an end date", () => {
    const { container } = render(<CollectionRail {...base} />)
    expect(container.textContent).not.toMatch(/ends in/i)
  })

  test("a promo takes the first slot, ahead of the offers", () => {
    const { container } = render(
      <CollectionRail
        {...base}
        promoKind='collection'
        promo={{ title: "Fresh drops", cta_label: "Browse", cta_href: "/shop" }}
      />,
    )
    const articles = container.querySelectorAll("article")
    expect(articles).toHaveLength(3)
    expect(articles[0]?.textContent).toContain("Fresh drops")
  })

  /** Nothing to show is nothing to render — not an empty titled rail. */
  test("renders nothing when it has neither offers nor a promo", () => {
    const { container } = render(<CollectionRail {...base} offers={[]} />)
    expect(container.firstChild).toBeNull()
  })
})
