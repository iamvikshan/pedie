import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen } from "@tests/utils"
import { Label } from "@components/ui/label"
import { Radio, RadioGroup } from "@components/ui/radio-group"

/**
 * THIS IS THE GATE THE FIRST COSS MIGRATION LACKED.
 *
 * `Radio` is deliberately a bare control: it renders its own indicator and
 * accepts no children. The card pattern is a `Label` WRAPPING the Radio, with
 * the selected look driven by `has-data-checked:` (CSS `:has()`).
 *
 * The first migration missed that and passed rich children into `Radio`, which
 * silently dropped them — the PDP lost every condition label, its
 * per-condition prices and its colour swatches, and nothing failed. So the
 * assertion that matters is not "the primitive renders" but "the content a
 * caller supplies is still on screen", plus the state hook the card styling
 * depends on.
 */
describe("RadioGroup card composition", () => {
  const Cards = () => (
    <RadioGroup defaultValue='excellent'>
      <Label className='has-data-checked:border-primary'>
        <Radio value='excellent' className='sr-only' />
        <span>Excellent</span>
        <span>from KES 103,499</span>
      </Label>
      <Label className='has-data-checked:border-primary'>
        <Radio value='good' className='sr-only' />
        <span>Good</span>
        <span>from KES 89,799</span>
      </Label>
    </RadioGroup>
  )

  test("renders the content the caller wrapped around each Radio", () => {
    render(<Cards />)
    // Both the label and the price must survive — these are exactly what the
    // failed migration dropped.
    expect(screen.getByText("Excellent")).toBeInTheDocument()
    expect(screen.getByText("from KES 103,499")).toBeInTheDocument()
    expect(screen.getByText("Good")).toBeInTheDocument()
    expect(screen.getByText("from KES 89,799")).toBeInTheDocument()
  })

  test("marks the selected radio so :has() can style its card", () => {
    render(<Cards />)
    const radios = screen.getAllByRole("radio")
    expect(radios).toHaveLength(2)
    // `has-data-checked:` on the wrapping Label depends on this state landing
    // on the nested control; without it the card never highlights.
    const checked = radios.filter(
      r =>
        r.getAttribute("aria-checked") === "true" ||
        r.hasAttribute("data-checked"),
    )
    expect(checked).toHaveLength(1)
  })

  test("Radio silently drops children, which is why this test exists", () => {
    // The type system does NOT protect you here: `RadioPrimitive.Root.Props`
    // extends the element's HTML props, so `children` type-checks fine and then
    // vanishes at runtime because the implementation renders its own Indicator
    // as its only child. That gap — legal to write, silently dropped — is the
    // exact shape of the bug that emptied the PDP, and only a runtime assertion
    // can catch it.
    //
    // If a future primitive swap makes `Radio` render children, this fails and
    // the card pattern gets revisited deliberately rather than by accident.
    const { container } = render(
      <RadioGroup defaultValue='a'>
        <Radio value='a'>SHOULD NOT RENDER</Radio>
      </RadioGroup>,
    )
    expect(container.textContent).not.toContain("SHOULD NOT RENDER")
  })
})
