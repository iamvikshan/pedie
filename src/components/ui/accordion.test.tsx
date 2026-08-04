import { describe, expect, test } from "bun:test"
import { fireEvent, render, screen } from "@tests/utils"
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "./accordion"

/**
 * A vendored primitive, unpatched, so this pins only the contract callers rely
 * on — not the vendor's markup. The offer stack leans on all three: the trigger
 * reporting its state, the panel being absent until opened, and one item
 * closing when another opens.
 */
function twoItems() {
  return render(
    <Accordion>
      <AccordionItem value='one'>
        <AccordionTrigger>First</AccordionTrigger>
        <AccordionPanel>first panel</AccordionPanel>
      </AccordionItem>
      <AccordionItem value='two'>
        <AccordionTrigger>Second</AccordionTrigger>
        <AccordionPanel>second panel</AccordionPanel>
      </AccordionItem>
    </Accordion>,
  )
}

describe("Accordion", () => {
  test("starts closed and says so", () => {
    twoItems()
    expect(screen.getByRole("button", { name: "First" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  })

  /**
   * `aria-expanded` is how the offer stack's own tests find the trigger, and
   * how a shopper's screen reader learns the stack can open at all.
   */
  test("opens on click and reports it", () => {
    twoItems()
    const trigger = screen.getByRole("button", { name: "First" })

    fireEvent.click(trigger)

    expect(trigger).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText("first panel")).toBeInTheDocument()
  })

  test("closes again on a second click", () => {
    twoItems()
    const trigger = screen.getByRole("button", { name: "First" })

    fireEvent.click(trigger)
    fireEvent.click(trigger)

    expect(trigger).toHaveAttribute("aria-expanded", "false")
  })

  /** The panel is a region tied to its trigger, not loose markup. */
  test("the panel is labelled by its trigger", () => {
    twoItems()
    fireEvent.click(screen.getByRole("button", { name: "First" }))

    const panel = screen.getByRole("region")
    const trigger = screen.getByRole("button", { name: "First" })
    expect(panel).toHaveAttribute("aria-labelledby", trigger.id)
  })

  test("one open at a time by default", () => {
    twoItems()

    fireEvent.click(screen.getByRole("button", { name: "First" }))
    fireEvent.click(screen.getByRole("button", { name: "Second" }))

    expect(screen.getByRole("button", { name: "First" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
    expect(screen.getByRole("button", { name: "Second" })).toHaveAttribute(
      "aria-expanded",
      "true",
    )
  })

  test("a disabled item does not open", () => {
    render(
      <Accordion>
        <AccordionItem value='one'>
          <AccordionTrigger disabled>Locked</AccordionTrigger>
          <AccordionPanel>hidden goods</AccordionPanel>
        </AccordionItem>
      </Accordion>,
    )
    const trigger = screen.getByRole("button", { name: "Locked" })

    fireEvent.click(trigger)

    expect(trigger).toHaveAttribute("aria-expanded", "false")
  })
})
