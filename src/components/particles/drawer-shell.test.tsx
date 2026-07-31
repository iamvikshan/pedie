import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen, fireEvent } from "@tests/utils"
import { DrawerShell } from "./drawer-shell"

function open(extra: Partial<React.ComponentProps<typeof DrawerShell>> = {}) {
  const closes: number[] = []
  const utils = render(
    <DrawerShell
      isOpen
      onClose={() => closes.push(1)}
      header={<h2>Your Bag</h2>}
      footer={<span>Subtotal</span>}
      {...extra}
    >
      <p>One item</p>
    </DrawerShell>,
  )
  return { closes, ...utils }
}

describe("DrawerShell", () => {
  test("renders header, body and footer when open", () => {
    open()
    expect(screen.getByText("Your Bag")).toBeInTheDocument()
    expect(screen.getByText("One item")).toBeInTheDocument()
    expect(screen.getByText("Subtotal")).toBeInTheDocument()
  })

  test("renders nothing when closed", () => {
    render(
      <DrawerShell isOpen={false} onClose={() => undefined}>
        <p>One item</p>
      </DrawerShell>,
    )
    expect(screen.queryByText("One item")).toBeNull()
  })

  /**
   * The a11y contract the hand-rolled drawer did not have.
   *
   * `glass-drawer` rendered a plain `motion.div` through `createPortal` with no
   * dialog role and no accessible name, so a screen reader announced the bag as
   * an unlabelled region — and, because there was no focus trap either, keyboard
   * focus stayed on the page behind the backdrop.
   */
  test("is a dialog and takes its accessible name from the header", () => {
    open()
    const dialog = screen.getByRole("dialog")
    expect(dialog).toBeInTheDocument()
    expect(dialog).toHaveAccessibleName("Your Bag")
  })

  test("Escape asks the caller to close", () => {
    // The sheet stays CONTROLLED: Base UI reports the intent and the caller's
    // store decides. If this component closed itself the store would drift out
    // of sync with what is on screen.
    const { closes } = open()
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
    expect(closes.length).toBeGreaterThan(0)
  })

  test("omits the header and footer regions when no slot is given", () => {
    render(
      <DrawerShell isOpen onClose={() => undefined}>
        <p>Just content</p>
      </DrawerShell>,
    )
    expect(screen.getByText("Just content")).toBeInTheDocument()
    expect(screen.queryByText("Subtotal")).toBeNull()
  })
})
