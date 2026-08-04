import { describe, expect, test } from "bun:test"
import { fireEvent, mockNextLink, render, screen } from "@tests/utils"

mockNextLink()

const { FooterGroup } = await import("./footer-group")

const LINKS = [
  { label: "Contact Us", href: "/contact" },
  { label: "FAQ", href: "/faq" },
] as const

describe("FooterGroup", () => {
  test("starts closed, with the section name as the control", () => {
    render(<FooterGroup title='Help' links={LINKS} />)
    expect(screen.getByRole("button", { name: "Help" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  })

  test("opens to its links", () => {
    render(<FooterGroup title='Help' links={LINKS} />)

    fireEvent.click(screen.getByRole("button", { name: "Help" }))

    expect(screen.getByRole("link", { name: "Contact Us" })).toHaveAttribute(
      "href",
      "/contact",
    )
    expect(screen.getByRole("link", { name: "FAQ" })).toBeInTheDocument()
  })

  /**
   * Each column is its own accordion root, which is what the native `<details>`
   * gave. Sharing one root would close Shop when Help opens, and a shopper
   * scanning the footer for one link would keep losing the column they had.
   */
  test("one column opening does not close another", () => {
    render(
      <>
        <FooterGroup title='Help' links={LINKS} />
        <FooterGroup title='Shop' links={[{ label: "Laptops", href: "/l" }]} />
      </>,
    )

    fireEvent.click(screen.getByRole("button", { name: "Help" }))
    fireEvent.click(screen.getByRole("button", { name: "Shop" }))

    expect(screen.getByRole("button", { name: "Help" })).toHaveAttribute(
      "aria-expanded",
      "true",
    )
    expect(screen.getByRole("button", { name: "Shop" })).toHaveAttribute(
      "aria-expanded",
      "true",
    )
  })

  /**
   * Mobile only. The desktop footer prints every column open as a heading and a
   * list, which is the whole point of having room.
   */
  test("is hidden from desktop, where the columns are already open", () => {
    const { container } = render(<FooterGroup title='Help' links={LINKS} />)
    expect(container.firstElementChild?.className).toContain("md:hidden")
  })
})
