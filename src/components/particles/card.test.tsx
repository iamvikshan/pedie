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

  test("renders badge and link action slots when provided and omits them when unused", () => {
    const { rerender, container } = render(
      <Card
        href='/x'
        title='t'
        media={null}
        badge={<span>Hot</span>}
        actions={<a href='https://example.com'>View offer</a>}
      />,
    )
    expect(screen.getByText("Hot")).toBeDefined()
    expect(
      screen.getByRole("link", { name: "View offer" }).getAttribute("href"),
    ).toBe("https://example.com")

    rerender(<Card href='/x' title='t' media={null} />)
    expect(screen.queryByText("Hot")).toBeNull()
    expect(container.querySelectorAll("button")).toHaveLength(0)
    expect(container.querySelectorAll("a")).toHaveLength(1)
  })
})
