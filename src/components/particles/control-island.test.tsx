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
 * The contract that matters most for this particle is that it never hides
 * focusable controls behind hover: `opacity-0` does not remove anything from
 * the tab order, so the old `md:opacity-0 md:group-hover:opacity-100` hero pill
 * put four invisible buttons in a keyboard user's path — including the pause
 * control WCAG 2.2.2 requires for the 6s autoplay.
 *
 * A first draft pinned that by asserting Tailwind class strings. Two reviewers
 * flagged it and they were right: AGENTS.md bans exactly that, because a test
 * on a utility string breaks on every legitimate restyle while proving nothing
 * about behaviour. happy-dom resolves no stylesheet, so the computed opacity is
 * not observable here either.
 *
 * So the guarantee moved OUT of this file and into the linter, where it applies
 * to every component rather than just this one: `pedie/no-hover-reveal`.
 */
