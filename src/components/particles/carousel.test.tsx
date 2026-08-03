import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen, fireEvent, waitFor } from "@tests/utils"
import {
  Carousel,
  CarouselItem,
  CarouselNav,
  CarouselNext,
  CarouselPrev,
  CarouselTrack,
  useCarousel,
} from "./carousel"

function Probe() {
  const { index, count } = useCarousel()
  return <output>{`${index}/${count}`}</output>
}

function Fixture({ count = 3, autoplay = false }) {
  return (
    <Carousel count={count} autoplay={autoplay} label='Featured deals'>
      <CarouselTrack>
        {Array.from({ length: count }, (_, i) => (
          <CarouselItem key={i}>
            <p>{`Slide ${i + 1}`}</p>
          </CarouselItem>
        ))}
      </CarouselTrack>
      <CarouselNav />
      <Probe />
    </Carousel>
  )
}

/** One animation frame plus a macrotask, so a scroll read can land and commit. */
async function settle() {
  await new Promise(resolve => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 0)
    })
  })
}

describe("Carousel", () => {
  test("is announced as a carousel, not an anonymous region", () => {
    render(<Fixture />)
    const region = screen.getByRole("region", { name: "Featured deals" })
    expect(region).toHaveAttribute("aria-roledescription", "carousel")
  })

  test("renders every slide in the track", () => {
    render(<Fixture count={3} />)
    expect(screen.getByText("Slide 1")).toBeInTheDocument()
    expect(screen.getByText("Slide 3")).toBeInTheDocument()
  })

  test("the track is a scroll-snap container, so swipe is the platform's job", () => {
    // The whole reason there is no drag handler in this component. If these
    // classes go, touch swipe silently stops working and nothing else fails.
    const { container } = render(<Fixture />)
    const track = container.querySelector('[data-slot="carousel-track"]')
    expect(track?.className).toContain("snap-x")
    expect(track?.className).toContain("snap-mandatory")
    expect(track?.className).toContain("overflow-x-auto")
  })

  test("slides are snap targets", () => {
    const { container } = render(<Fixture />)
    const items = container.querySelectorAll('[data-slot="carousel-item"]')
    expect(items).toHaveLength(3)
    expect(items[0]?.className).toContain("snap-start")
  })

  /**
   * Same justification as the scroll-snap tests above: a DOM test cannot
   * exercise scroll behaviour, so the classes that produce it are the contract.
   *
   * `last:snap-end` is the load-bearing half. A narrowed item cannot reach
   * `snap-start` at maximum scroll — it falls short by exactly the peek amount
   * — so under `snap-mandatory` the browser refuses to rest there and the final
   * item is unreachable. Drop it and nothing else in the suite notices.
   */
  test("peek narrows the item and keeps the last one reachable", () => {
    const { container } = render(
      <Carousel count={2} label='Peeking'>
        <CarouselTrack>
          <CarouselItem peek>A</CarouselItem>
          <CarouselItem peek>B</CarouselItem>
        </CarouselTrack>
      </Carousel>,
    )
    const items = container.querySelectorAll('[data-slot="carousel-item"]')
    expect(items[0]?.className).toContain("w-[88%]")
    expect(items[0]?.className).toContain("last:snap-end")
  })

  test("without peek a slide fills the track", () => {
    const { container } = render(<Fixture />)
    const items = container.querySelectorAll('[data-slot="carousel-item"]')
    expect(items[0]?.className).toContain("w-full")
    expect(items[0]?.className).not.toContain("w-[88%]")
  })

  test("next and prev move the index and wrap at both ends", () => {
    render(<Fixture count={3} />)
    expect(screen.getByRole("status")).toHaveTextContent("0/3")

    fireEvent.click(screen.getByLabelText("Next slide"))
    expect(screen.getByRole("status")).toHaveTextContent("1/3")

    // Backwards off the start must land on the last slide, not index -1.
    fireEvent.click(screen.getByLabelText("Previous slide"))
    fireEvent.click(screen.getByLabelText("Previous slide"))
    expect(screen.getByRole("status")).toHaveTextContent("2/3")
  })

  test("nav hides itself when there is nothing to navigate", () => {
    render(<Fixture count={1} />)
    expect(screen.queryByLabelText("Next slide")).toBeNull()
  })

  test("position is announced politely for screen readers", () => {
    // Arrows alone never say where you landed.
    render(<Fixture count={4} />)
    fireEvent.click(screen.getByLabelText("Next slide"))
    expect(screen.getByText("Slide 2 of 4")).toBeInTheDocument()
  })

  test("prev and next can be placed independently, for flanking layouts", () => {
    // The sibling pickers put one button on each side of the card, so a
    // component that always rendered the pair together could not serve them.
    render(
      <Carousel count={3}>
        <CarouselPrev />
        <CarouselTrack>
          <CarouselItem>
            <p>Slide 1</p>
          </CarouselItem>
          <CarouselItem>
            <p>Slide 2</p>
          </CarouselItem>
          <CarouselItem>
            <p>Slide 3</p>
          </CarouselItem>
        </CarouselTrack>
        <CarouselNext />
      </Carousel>,
    )
    expect(screen.getByLabelText("Previous slide")).toBeInTheDocument()
    expect(screen.getByLabelText("Next slide")).toBeInTheDocument()
  })

  /**
   * THE STUTTER. `scroll-smooth` means the track has not moved when `goTo`
   * returns, so a scroll frame arriving mid-animation still finds the previous
   * slide nearest. Ungated, the reader writes that back and the dash jumps to
   * the target, snaps to the slide being left, then arrives — measured in a
   * browser as 0,1,0,1 for a single press, on every carousel including the
   * hero.
   *
   * happy-dom lays everything out at offset 0, so its "nearest" is always slide
   * 0. That is exactly the contradicting value the gate has to swallow here,
   * and exactly the value the next test proves it stops swallowing.
   */
  test("a scroll frame mid-animation cannot undo a step", async () => {
    const { container } = render(<Fixture count={3} />)
    fireEvent.click(screen.getByLabelText("Next slide"))
    expect(screen.getByRole("status")).toHaveTextContent("1/3")

    const track = container.querySelector(
      '[data-slot="carousel-track"]',
    ) as Element
    fireEvent.scroll(track)
    await settle()

    expect(screen.getByRole("status")).toHaveTextContent("1/3")
  })

  /**
   * The gate must not outlive the animation it guards. A visitor who grabs the
   * track has overridden the destination, and if the gate stayed shut every
   * later swipe would leave the indicator behind.
   */
  test("taking hold of the track hands the index back to scroll", async () => {
    const { container } = render(<Fixture count={3} />)
    fireEvent.click(screen.getByLabelText("Next slide"))
    expect(screen.getByRole("status")).toHaveTextContent("1/3")

    const track = container.querySelector(
      '[data-slot="carousel-track"]',
    ) as Element
    // Dispatched directly: `fireEvent.pointerDown` builds a `PointerEvent`,
    // which happy-dom does not deliver to a native listener.
    track.dispatchEvent(new Event("pointerdown"))
    fireEvent.scroll(track)

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("0/3")
    })
  })

  test("a control outside the provider fails loudly", () => {
    // Silently no-oping would mean a nav that renders and does nothing.
    expect(() => render(<CarouselNav />)).toThrow(/inside <Carousel>/)
  })
})
