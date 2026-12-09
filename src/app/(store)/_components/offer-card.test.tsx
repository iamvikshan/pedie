import type { PublicVwHomepageCollectionsRow } from "@schemas/supazod"
import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react"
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

const { useBagContentsStore } = await import("@/store/bagContentsStore")
beforeEach(() => {
  useBagContentsStore.getState().setContents({})
})
const refresh = mock(() => {})
const add = mock(() =>
  Promise.resolve({ success: true, error: undefined as string | undefined }),
)
await mock.module("next/navigation", () => ({ useRouter: () => ({ refresh }) }))
await mock.module("@lib/actions/orders", () => ({ addOrderItem: add }))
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
    can_purchase: true,
    availability_label: "3 in stock",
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
  test("renders the view-supplied availability_label", () => {
    render(
      <OfferCard
        offer={card({
          offer_type: "standard",
          availability_label: "3 in stock",
        })}
      />,
    )
    expect(screen.getByText(/3 in stock/i)).toBeDefined()
  })

  /** A preorder has no stock to run out of, so the view emits null. */
  test("omits availability when the view provides null", () => {
    render(
      <OfferCard
        offer={card({
          offer_type: "preorder",
          quantity: 0,
          availability_label: null,
        })}
      />,
    )
    expect(screen.queryByText(/in stock/i)).toBeNull()
  })

  /**
   * The line is omitted where the action already says it. A paragraph reading
   * "order on WhatsApp" above a button reading "Order on WhatsApp" is chrome.
   */
  test("says nothing where the action already says it", () => {
    render(
      <OfferCard
        offer={card({ offer_type: "offsite", availability_label: null })}
      />,
    )
    expect(screen.getAllByText(/order on whatsapp/i)).toHaveLength(1)
  })

  test("disables add and preorder buttons when can_purchase is false", () => {
    const { rerender } = render(
      <OfferCard
        offer={card({
          offer_type: "standard",
          can_purchase: false,
          availability_label: "sold out",
        })}
      />,
    )
    expect(
      (screen.getByRole("button", { name: /add to bag/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)

    rerender(
      <OfferCard
        offer={card({
          offer_type: "preorder",
          can_purchase: false,
          availability_label: null,
        })}
      />,
    )
    expect(
      (screen.getByRole("button", { name: /preorder/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
  })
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
    can_purchase: true,
    availability_label: "2 in stock",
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

const { CollectionRailSection } = await import("./collection-rail-section")

function row(
  patch: Partial<PublicVwHomepageCollectionsRow> = {},
): PublicVwHomepageCollectionsRow {
  return {
    collection_id: "c-1",
    slug: "hot-deals",
    title: "Hot Deals",
    subtitle: "Flash pricing while stock lasts",
    display_order: 1,
    badge_kind: "sale",
    badge_text: "flash sale",
    ends_at: "2099-01-01T00:00:00+00:00",
    has_timer: true,
    promo_kind: null,
    promo: null,
    shown_count: 0,
    total_count: 0,
    items: [],
    ...patch,
  } as PublicVwHomepageCollectionsRow
}

/**
 * `items` and `promo` are jsonb INSIDE an already-validated row, so codegen
 * types both as `Json` and neither is checked by the fetcher's parse. This is
 * where they first become data anyone renders, so this is where they are
 * validated.
 */
describe("CollectionRailSection", () => {
  test("drops the rail rather than the page when items are malformed", () => {
    const { container } = render(
      <CollectionRailSection
        collection={row({ items: [{ nonsense: true }] })}
      />,
    )
    // Contained, not fatal: the homepage has five other sections on it.
    expect(container.firstChild).toBeNull()
  })

  test("renders nothing for an empty collection", () => {
    const { container } = render(<CollectionRailSection collection={row()} />)
    expect(container.firstChild).toBeNull()
  })

  /**
   * A malformed PROMO must not take the offers down with it — the rail is still
   * worth showing without its merchandising cell.
   */
  test("keeps the rail when only the promo is malformed", () => {
    render(
      <CollectionRailSection
        collection={row({
          promo: { title: 42 },
          promo_kind: "collection",
          items: [homepageItem()],
          shown_count: 1,
          total_count: 1,
        })}
      />,
    )
    // No promo rendered, and no throw.
    expect(screen.getByRole("heading", { name: "Hot Deals" })).toBeDefined()
    expect(screen.getByRole("article")).toBeDefined()
    expect(screen.queryByText("42")).toBeNull()
  })

  /**
   * `has_timer` is the view's derived answer to "is there a live window". When
   * it is false the countdown must not appear even though `ends_at` has a value.
   */
  test("suppresses the countdown when the window is not live", () => {
    const { container } = render(
      <CollectionRailSection
        collection={row({ has_timer: false, items: [homepageItem()] })}
      />,
    )
    expect(screen.getByRole("article")).toBeDefined()
    expect(container.textContent).not.toMatch(/ends in/i)
  })
})

function homepageItem() {
  const { is_representative: _representative, ...item } = card()
  return item
}

describe("bag mutation", () => {
  test("refreshes server bag state after a successful card add", async () => {
    refresh.mockClear()
    add.mockResolvedValueOnce({ success: true, error: undefined })
    render(<OfferCard offer={card()} />)
    fireEvent.click(screen.getByRole("button", { name: /add to bag/i }))
    await waitFor(() => {
      expect(refresh).toHaveBeenCalledTimes(1)
    })
    act(() => {
      useBagContentsStore
        .getState()
        .setContents({ "22222222-2222-4222-8222-222222222222": "item-1" })
    })
    expect(screen.getByRole("button", { name: /in your bag/i })).toBeDisabled()
    act(() => {
      useBagContentsStore.getState().setContents({})
    })
    expect(
      screen.getByRole("button", { name: /add to bag/i }),
    ).not.toBeDisabled()
  })
  test("keeps the bag unchanged and shows an error toast after a failed add", async () => {
    const { useToastStore } = await import("@/store/toastStore")
    useToastStore.setState({ toasts: [] })
    refresh.mockClear()
    add.mockResolvedValueOnce({ success: false, error: "Out of stock" })
    render(<OfferCard offer={card()} />)
    fireEvent.click(screen.getByRole("button", { name: /add to bag/i }))
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /add to bag/i }),
      ).not.toBeDisabled(),
    )
    expect(refresh).not.toHaveBeenCalled()
    expect(useToastStore.getState().toasts).toHaveLength(1)
    expect(useToastStore.getState().toasts[0]?.type).toBe("error")
    expect(useToastStore.getState().toasts[0]?.description).toBe("Out of stock")
  })
  test("shows an error toast when addOrderItem rejects", async () => {
    const { useToastStore } = await import("@/store/toastStore")
    useToastStore.setState({ toasts: [] })
    refresh.mockClear()
    add.mockRejectedValueOnce(new Error("Network down"))
    render(<OfferCard offer={card()} />)
    fireEvent.click(screen.getByRole("button", { name: /add to bag/i }))
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /add to bag/i }),
      ).not.toBeDisabled(),
    )
    expect(refresh).not.toHaveBeenCalled()
    expect(useToastStore.getState().toasts).toHaveLength(1)
    expect(useToastStore.getState().toasts[0]?.type).toBe("error")
    expect(useToastStore.getState().toasts[0]?.description).toBe("Network down")
  })
  test.each([null, 0, -1])("disables standard stock %s", quantity => {
    render(<OfferCard offer={card({ quantity, can_purchase: false })} />)
    expect(screen.getByRole("button", { name: /add to bag/i })).toBeDisabled()
  })
})

const { CatalogPageLayout } = await import("./catalog-page-layout")
test("a collection keeps two offer types of the same product", () => {
  render(
    <CatalogPageLayout
      initialOffers={[
        card(),
        card({
          offer_id: "33333333-3333-4333-8333-333333333333",
          offer_type: "preorder",
        }),
      ]}
      resultsCount={2}
      currentFilters={{}}
      currentSort='newest'
      sidebar={null}
      activeFilters={null}
      sortDropdown={null}
      pagination={null}
    />,
  )
  expect(screen.getAllByRole("article")).toHaveLength(2)
  expect(screen.getByRole("button", { name: /add to bag/i })).toBeDefined()
  expect(screen.getByRole("button", { name: /preorder/i })).toBeDefined()
})

test.each(["standard", "preorder"] as const)(
  "%s membership follows removal from the bag",
  offer_type => {
    const offer = card({ offer_type })
    const offerId = offer.offer_id
    if (!offerId) throw new Error("Fixture requires an offer ID")
    act(() => {
      useBagContentsStore.getState().setContents({ [offerId]: "item-1" })
    })
    render(<OfferCard offer={offer} />)
    expect(screen.getByRole("button")).toBeDisabled()
    act(() => {
      useBagContentsStore.getState().setContents({})
    })
    expect(screen.getByRole("button")).not.toBeDisabled()
  },
)
test("card links preserve the exact encoded SKU", () => {
  render(<OfferCard offer={card({ sku: "preorder 256&blue" })} />)
  expect(
    screen.getByRole("link", { name: /view iphone/i }).getAttribute("href"),
  ).toBe("/products/iphone-15-pro?sku=preorder+256%26blue")
})
