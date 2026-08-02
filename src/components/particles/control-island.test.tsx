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

  /**
   * Regression, and the reason this particle exists rather than a `className`
   * on the old dock.
   *
   * The hero pill was `md:opacity-0 md:group-hover:opacity-100`. `opacity-0`
   * leaves controls in the tab order, so a keyboard user tabbed into four
   * invisible buttons — including the pause control that WCAG 2.2.2 requires
   * be available for the 6s autoplay. Resting opacity must never be zero, and
   * focus must raise it, or the keyboard path silently regresses.
   */
  test("is never fully transparent at rest, and lifts on focus as well as hover", () => {
    render(
      <ControlIsland>
        <button type='button'>Pause slideshow</button>
      </ControlIsland>,
    )
    const island = screen.getByRole("button", {
      name: "Pause slideshow",
    }).parentElement

    expect(island?.className).toContain("opacity-70")
    expect(island?.className).not.toContain("opacity-0")
    expect(island?.className).toContain("focus-within:opacity-100")
    expect(island?.className).toContain("hover:opacity-100")
  })
})
