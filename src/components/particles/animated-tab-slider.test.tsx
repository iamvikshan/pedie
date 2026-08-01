import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen, fireEvent, mockFramerMotion } from "@tests/utils"
import { AnimatedTabSlider, type TabOption } from "./animated-tab-slider"

mockFramerMotion()

/**
 * This component is a known Tabs imposter, scheduled for replacement by a
 * Tabs-based PillDock particle (see the note in the source and
 * openwiki/architecture/shadcn-migration.md §Deferments).
 *
 * It is tested anyway, and specifically for its KEYBOARD BEHAVIOUR, because that
 * is the part a rewrite has to preserve. Everything asserted here is behaviour
 * Base UI's `Tabs` provides for free — arrow-key movement, wrap-around, Home/End
 * and a roving tabindex — so these tests double as the acceptance criteria for
 * the replacement. If the PillDock rewrite keeps them passing, no keyboard user
 * loses anything.
 */
const OPTIONS: TabOption[] = [
  { id: "orders", label: "Orders" },
  { id: "addresses", label: "Addresses" },
  { id: "settings", label: "Settings" },
]

function setup(activeId = "orders") {
  const calls: string[] = []
  // `unmount` is returned because RTL only auto-cleans BETWEEN tests. A test
  // that renders two scenarios leaves both mounted, and `getByRole("tablist")`
  // then throws on finding multiple matches.
  const { unmount } = render(
    <AnimatedTabSlider
      options={OPTIONS}
      activeId={activeId}
      onChange={id => calls.push(id)}
    />,
  )
  return { calls, tablist: screen.getByRole("tablist"), unmount }
}

describe("AnimatedTabSlider", () => {
  test("exposes a tablist with one tab per option", () => {
    setup()
    expect(screen.getAllByRole("tab")).toHaveLength(OPTIONS.length)
    expect(screen.getByText("Orders")).toBeInTheDocument()
  })

  test("marks only the active tab as selected", () => {
    setup("addresses")
    const selected = screen
      .getAllByRole("tab")
      .filter(t => t.getAttribute("aria-selected") === "true")
    expect(selected).toHaveLength(1)
    expect(selected[0]).toHaveTextContent("Addresses")
  })

  test("uses a roving tabindex so the group is one tab stop", () => {
    setup("addresses")
    const tabs = screen.getAllByRole("tab")
    // Exactly one tab is reachable by Tab; the rest are reached with arrows.
    expect(tabs.filter(t => t.getAttribute("tabindex") === "0")).toHaveLength(1)
    expect(tabs.filter(t => t.getAttribute("tabindex") === "-1")).toHaveLength(
      OPTIONS.length - 1,
    )
  })

  test("ArrowRight and ArrowDown move to the next tab", () => {
    const a = setup("orders")
    fireEvent.keyDown(a.tablist, { key: "ArrowRight" })
    expect(a.calls).toEqual(["addresses"])
    a.unmount()

    const b = setup("orders")
    fireEvent.keyDown(b.tablist, { key: "ArrowDown" })
    expect(b.calls).toEqual(["addresses"])
  })

  test("ArrowLeft and ArrowUp move to the previous tab", () => {
    const a = setup("addresses")
    fireEvent.keyDown(a.tablist, { key: "ArrowLeft" })
    expect(a.calls).toEqual(["orders"])
    a.unmount()

    const b = setup("addresses")
    fireEvent.keyDown(b.tablist, { key: "ArrowUp" })
    expect(b.calls).toEqual(["orders"])
  })

  test("movement wraps around at both ends", () => {
    // Forward off the end lands on the first tab...
    const fwd = setup("settings")
    fireEvent.keyDown(fwd.tablist, { key: "ArrowRight" })
    expect(fwd.calls).toEqual(["orders"])
    fwd.unmount()

    // ...and backward off the start lands on the last, which is the case a naive
    // `index - 1` gets wrong by producing -1.
    const back = setup("orders")
    fireEvent.keyDown(back.tablist, { key: "ArrowLeft" })
    expect(back.calls).toEqual(["settings"])
  })

  test("Home and End jump to the first and last tab", () => {
    const home = setup("addresses")
    fireEvent.keyDown(home.tablist, { key: "Home" })
    expect(home.calls).toEqual(["orders"])
    home.unmount()

    const end = setup("addresses")
    fireEvent.keyDown(end.tablist, { key: "End" })
    expect(end.calls).toEqual(["settings"])
  })

  test("ignores keys it does not handle", () => {
    // The handler returns early for anything else and must NOT call
    // preventDefault, or it would swallow typing and shortcuts.
    const { calls, tablist } = setup()
    fireEvent.keyDown(tablist, { key: "a" })
    fireEvent.keyDown(tablist, { key: "Enter" })
    expect(calls).toEqual([])
  })

  test("each tab is wired to its panel", () => {
    setup()
    for (const opt of OPTIONS) {
      const tab = screen.getByText(opt.label).closest('[role="tab"]')
      expect(tab).toHaveAttribute("aria-controls", `panel-${opt.id}`)
      expect(tab).toHaveAttribute("id", `tab-${opt.id}`)
    }
  })
})
