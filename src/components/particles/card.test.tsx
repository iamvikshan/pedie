import { describe, expect, test } from "bun:test"
import { render, screen } from "@testing-library/react"
import { Card } from "./card"

describe("Card", () => {
  /**
   * THE REASON THIS PRIMITIVE EXISTS. The card opens a page and the buttons on
   * it do something else — add to a bag, leave for a retailer. A `<button>`
   * inside an `<a>` is invalid HTML and breaks both, so the anchor lives on the
   * title and the action row sits above a stretched overlay.
   */
  test("puts the anchor on the title, never around the actions", () => {
    const { container } = render(
      <Card
        href='/products/x'
        title='iPhone 15 Pro'
        media={null}
        actions={<button type='button'>Add to Bag</button>}
      />,
    )

    const anchor = container.querySelector("a")
    expect(anchor).not.toBeNull()
    // The invalid nesting, asserted directly: no button may descend from a link.
    expect(anchor?.querySelector("button")).toBeNull()
    expect(screen.getByRole("button", { name: "Add to Bag" })).toBeDefined()
  })

  test("the title link covers the card via a stretched pseudo-element", () => {
    const { container } = render(
      <Card href='/products/x' title='iPhone' media={null} />,
    )
    expect(container.querySelector("a")?.className).toContain("after:inset-0")
  })

  /**
   * The action row must outrank the overlay, or the card swallows every press
   * meant for a button.
   */
  test("stacks the actions above the overlay", () => {
    const { container } = render(
      <Card
        href='/x'
        title='t'
        media={null}
        actions={<button type='button'>Go</button>}
      />,
    )
    const row = container.querySelector("button")?.parentElement
    expect(row?.className).toContain("z-10")
  })

  test("omits the badge and action slots when unused", () => {
    const { container } = render(<Card href='/x' title='t' media={null} />)
    expect(container.querySelectorAll("button")).toHaveLength(0)
  })
})
