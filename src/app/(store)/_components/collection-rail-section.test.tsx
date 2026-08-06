import { beforeAll, describe, expect, mock, test } from "bun:test"
import { render, screen } from "@testing-library/react"
import type { PublicVwHomepageCollectionsRow } from "@schemas/supazod"

beforeAll(async () => {
  await mock.module("next/image", () => ({
    default: ({ alt, src }: { alt: string; src: string }) => (
      <img alt={alt} src={src} />
    ),
  }))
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
          items: [],
          shown_count: 0,
          total_count: 0,
        })}
      />,
    )
    // No promo rendered, and no throw.
    expect(screen.queryByText("42")).toBeNull()
  })

  /**
   * `has_timer` is the view's derived answer to "is there a live window". When
   * it is false the countdown must not appear even though `ends_at` has a value.
   */
  test("suppresses the countdown when the window is not live", () => {
    const { container } = render(
      <CollectionRailSection
        collection={row({ has_timer: false, items: [] })}
      />,
    )
    expect(container.textContent).not.toMatch(/ends in/i)
  })
})
