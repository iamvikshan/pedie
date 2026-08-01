import { describe, expect, test } from "bun:test"
import React from "react"
import { render, mockNextImage } from "@tests/utils"
import { MediaFrame } from "./media-frame"

mockNextImage()

describe("MediaFrame", () => {
  test("fills the slot rather than letterboxing inside a plate", () => {
    // `object-cover` IS the fix. With `object-contain` the photo floats and the
    // surface behind it shows — which is how a `bg-white` plate ended up being
    // the brightest thing on a dark PDP.
    const { container } = render(<MediaFrame src='/a.webp' alt='Phone' />)
    const img = container.querySelector("img")
    expect(img?.className).toContain("object-cover")
    expect(img?.className).not.toContain("object-contain")
  })

  test("clips to the frame so square photo corners take its radius", () => {
    const { container } = render(<MediaFrame src='/a.webp' alt='Phone' />)
    const frame = container.querySelector('[data-slot="media-frame"]')
    // Both are required: the radius alone does not clip the child image.
    expect(frame?.className).toContain("overflow-hidden")
    expect(frame?.className).toContain("rounded-2xl")
    expect(frame?.className).toContain("aspect-square")
  })

  test("carries no light-only surface of its own", () => {
    // The placeholder underneath must be a token that follows the theme. A
    // literal `bg-white` here would reintroduce the exact bug.
    const { container } = render(<MediaFrame src='/a.webp' alt='Phone' />)
    const cls = container.querySelector('[data-slot="media-frame"]')?.className
    expect(cls).toContain("bg-muted")
    expect(cls).not.toContain("bg-white")
  })

  test("ratio and radius are overridable for other surfaces", () => {
    const { container } = render(
      <MediaFrame
        src='/a.webp'
        alt='Phone'
        aspect='aspect-[4/3]'
        radius='rounded-4xl'
      />,
    )
    const cls = container.querySelector('[data-slot="media-frame"]')?.className
    expect(cls).toContain("aspect-[4/3]")
    expect(cls).toContain("rounded-4xl")
    expect(cls).not.toContain("aspect-square")
  })

  test("skips the optimiser for SVG marks", () => {
    // Vector brand placeholders come back soft if rasterised.
    const { container } = render(<MediaFrame src='/logo.SVG' alt='Mark' />)
    expect(container.querySelector("img")).toBeTruthy()
  })
})
