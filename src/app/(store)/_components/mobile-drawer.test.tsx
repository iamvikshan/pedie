import { describe, expect, test } from "bun:test"
import {
  fireEvent,
  mockNextImage,
  mockNextLink,
  mockNextNavigation,
  render,
  screen,
} from "@tests/utils"
import type { PublicBrandsRow, PublicCategoriesRow } from "@schemas/supazod"

mockNextLink()
mockNextImage()
mockNextNavigation()

const { MobileDrawer } = await import("./mobile-drawer")

function category(
  over: Partial<PublicCategoriesRow> & { id: string; name: string },
): PublicCategoriesRow {
  return {
    parent_id: null,
    slug: over.name.toLowerCase(),
    is_active: true,
    ...over,
  } as PublicCategoriesRow
}

/**
 * A parent with children and a childless leaf, because the two take different
 * branches — the eph dataset has neither, so this is the only place the
 * disclosure gets exercised at all.
 */
const CATEGORIES = [
  category({ id: "phones", name: "Smartphones" }),
  category({ id: "laptops", name: "Laptops" }),
  category({ id: "android", name: "Android", parent_id: "phones" }),
  category({ id: "ios", name: "iPhone", parent_id: "phones" }),
  category({ id: "gaming", name: "Gaming", parent_id: "laptops" }),
]

const NO_BRANDS: PublicBrandsRow[] = []
const noop = () => {}

function renderDrawer() {
  return render(
    <MobileDrawer
      isOpen
      onClose={noop}
      categories={CATEGORIES}
      brands={NO_BRANDS}
    />,
  )
}

describe("MobileDrawer categories", () => {
  /**
   * Leaves navigate, parents expand, and the element must match the role. A
   * `Link` inside a `Button` is invalid HTML and breaks keyboard activation.
   */
  test("a parent is a disclosure and a leaf is a link", () => {
    renderDrawer()
    expect(
      screen.getByRole("button", { name: /smartphones/i }),
    ).toHaveAttribute("aria-expanded", "false")
    expect(
      screen.getByRole("link", { name: "Explore All Categories" }),
    ).toBeInTheDocument()
  })

  test("opening a parent reveals its children and a way to see them all", () => {
    renderDrawer()

    fireEvent.click(screen.getByRole("button", { name: /smartphones/i }))

    expect(screen.getByRole("link", { name: "Android" })).toHaveAttribute(
      "href",
      "/shop/android",
    )
    expect(screen.getByRole("link", { name: "iPhone" })).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "View All Smartphones" }),
    ).toBeInTheDocument()
  })

  /**
   * The drawer owns which category is open, so opening one closes the last.
   * Without that the drawer grows past the viewport and the shopper loses the
   * category list they were scanning.
   */
  test("only one category is open at a time", () => {
    renderDrawer()
    const phones = screen.getByRole("button", { name: /smartphones/i })
    const laptops = screen.getByRole("button", { name: /laptops/i })

    fireEvent.click(phones)
    expect(phones).toHaveAttribute("aria-expanded", "true")

    fireEvent.click(laptops)

    expect(phones).toHaveAttribute("aria-expanded", "false")
    expect(laptops).toHaveAttribute("aria-expanded", "true")
  })

  test("a parent closes again on a second press", () => {
    renderDrawer()
    const phones = screen.getByRole("button", { name: /smartphones/i })

    fireEvent.click(phones)
    fireEvent.click(phones)

    expect(phones).toHaveAttribute("aria-expanded", "false")
  })

  /**
   * The trigger is a disclosure, not a `Button` stripped of its own shape —
   * `Button`'s base `whitespace-nowrap` and centring fight long category names,
   * which is what `pedie/no-button-as-container` is there to catch.
   */
  test("the trigger is the accordion's, not a dismantled Button", () => {
    renderDrawer()
    const trigger = screen.getByRole("button", { name: /smartphones/i })
    expect(trigger).toHaveAttribute("data-slot", "accordion-trigger")

    fireEvent.click(trigger)

    // The panel only mounts once open, and the drawer portals its content, so
    // this is not under the render root.
    expect(
      document.querySelector('[data-slot="accordion-panel"]'),
    ).not.toBeNull()
  })
})
