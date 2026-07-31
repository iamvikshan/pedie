import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen, fireEvent } from "@tests/utils"
import {
  Carousel,
  CarouselItem,
  CarouselNav,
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

  test("a control outside the provider fails loudly", () => {
    // Silently no-oping would mean a nav that renders and does nothing.
    expect(() => render(<CarouselNav />)).toThrow(/inside <Carousel>/)
  })
})
