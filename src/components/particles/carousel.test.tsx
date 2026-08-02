import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen, fireEvent } from "@tests/utils"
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

  test("a control outside the provider fails loudly", () => {
    // Silently no-oping would mean a nav that renders and does nothing.
    expect(() => render(<CarouselNav />)).toThrow(/inside <Carousel>/)
  })
})
