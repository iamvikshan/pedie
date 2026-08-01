import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen, fireEvent } from "@tests/utils"
import { CarouselIndicator } from "./carousel-indicator"

describe("CarouselIndicator", () => {
  test("renders one control per slide and marks the active one", () => {
    render(
      <CarouselIndicator
        count={4}
        activeIndex={2}
        onSelect={() => undefined}
      />,
    )
    const dots = screen.getAllByRole("button")
    expect(dots).toHaveLength(4)
    expect(
      dots.filter(d => d.getAttribute("aria-current") === "true"),
    ).toHaveLength(1)
    expect(dots[2]).toHaveAttribute("aria-current", "true")
  })

  test("the active pip stretches into a dash, the rest stay dots", () => {
    // This IS the component: dot -> dash is the whole visual language.
    const { container } = render(
      <CarouselIndicator
        count={3}
        activeIndex={0}
        onSelect={() => undefined}
      />,
    )
    const pips = [...container.querySelectorAll("button > span")]
    expect(pips[0]?.className).toContain("w-4")
    expect(pips[1]?.className).toContain("w-1.5")
    expect(pips[1]?.className).not.toContain("w-4")
  })

  test("selecting a dot reports its index", () => {
    const picked: number[] = []
    render(
      <CarouselIndicator
        count={3}
        activeIndex={0}
        onSelect={i => picked.push(i)}
      />,
    )
    fireEvent.click(screen.getByLabelText("Go to slide 3"))
    expect(picked).toEqual([2])
  })

  test("without onSelect it is decoration, not a control", () => {
    // A read-only indicator must not add fake buttons to the tab order or
    // announce itself as pressable when nothing happens on press.
    render(<CarouselIndicator count={3} activeIndex={1} />)
    expect(screen.queryAllByRole("button")).toHaveLength(0)
  })

  test("renders nothing for a single slide", () => {
    // One dot communicates nothing and just takes up space.
    const { container } = render(
      <CarouselIndicator count={1} activeIndex={0} />,
    )
    expect(
      container.querySelector('[data-slot="carousel-indicator"]'),
    ).toBeNull()
  })

  test("contrast tone inverts for use over imagery", () => {
    // The hero sits this over photography inside the glass pill, where the
    // themed foreground colour would disappear against the artwork.
    const { container } = render(
      <CarouselIndicator count={2} activeIndex={0} tone='contrast' />,
    )
    const pip =
      container.querySelector("span > span") ?? container.querySelector("span")
    expect(pip?.className).toContain("bg-white")
  })

  test("is a labelled group so the dots are not loose in the tree", () => {
    render(
      <CarouselIndicator count={3} activeIndex={0} label='Featured deals' />,
    )
    expect(
      screen.getByRole("group", { name: "Featured deals" }),
    ).toBeInTheDocument()
  })
})
