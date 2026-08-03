import { describe, expect, test } from "bun:test"
import { render, screen } from "@tests/utils"
import { ControlIsland } from "./control-island"

describe("ControlIsland", () => {
  test("renders the controls it is given", () => {
    render(
      <ControlIsland>
        <button type='button'>Previous slide</button>
        <button type='button'>Pause slideshow</button>
      </ControlIsland>,
    )
    expect(
      screen.getByRole("button", { name: "Previous slide" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Pause slideshow" }),
    ).toBeInTheDocument()
  })

  /**
   * It is a surface, not a landmark. Its children already carry the semantics —
   * `CarouselIndicator` exposes its own labelled group and `CarouselStatus`
   * announces the position — so an outer `role="group"` would add a redundant
   * layer for assistive tech to walk through.
   */
  test("adds no ARIA grouping of its own", () => {
    render(
      <ControlIsland>
        <button type='button'>Previous slide</button>
      </ControlIsland>,
    )
    expect(screen.queryByRole("group")).toBeNull()
  })

  test("keeps its controls reachable in the tab order", () => {
    render(
      <ControlIsland>
        <button type='button'>Previous slide</button>
        <button type='button'>Next slide</button>
      </ControlIsland>,
    )
    for (const name of ["Previous slide", "Next slide"]) {
      expect(screen.getByRole("button", { name })).not.toHaveAttribute(
        "tabindex",
        "-1",
      )
    }
  })
})

/*
 * NOTE ON WHAT IS NOT TESTED HERE.
 *
 * The contract that matters most for this particle — that it never hides
 * focusable controls behind hover — lives in the linter as
 * `pedie/no-hover-reveal`, not here. It belongs there because it applies to
 * every component rather than this one, and because happy-dom resolves no
 * stylesheet, so computed opacity is not observable in a DOM test anyway. The
 * alternative, asserting Tailwind class strings, is what AGENTS.md bans: such a
 * test breaks on every legitimate restyle while proving nothing about
 * behaviour.
 */
