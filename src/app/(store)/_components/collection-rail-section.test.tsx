import { expect, test } from "bun:test"
import { publicVwHomepageCollectionsRowSchema } from "@schemas/supazod"
import { render } from "@testing-library/react"
import { CollectionRailSection } from "./collection-rail-section"

test("a valid empty homepage collection renders no section", () => {
  const collection = publicVwHomepageCollectionsRowSchema.parse({
    badge_kind: null,
    badge_text: null,
    collection_id: null,
    display_order: null,
    ends_at: null,
    has_timer: false,
    items: [],
    promo: null,
    promo_kind: null,
    shown_count: 0,
    slug: "empty",
    subtitle: null,
    title: "Empty",
    total_count: 0,
  })
  const { container } = render(
    <CollectionRailSection collection={collection} />,
  )
  expect(container.querySelector("section")).toBeNull()
})
