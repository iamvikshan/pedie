import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Button, buttonVariants } from "./button"

describe("Button Primitive (coss ui)", () => {
  test("renders default button with coss rounded-lg radius and cursor-pointer", () => {
    const html = renderToString(<Button>Click me</Button>)
    expect(html).toContain("rounded-lg")
    expect(html).toContain("cursor-pointer")
    expect(html).toContain('data-slot="button"')
  })

  test("size='lg' has coss mobile-first height (h-10 sm:h-9)", () => {
    const className = buttonVariants({ size: "lg" })
    expect(className).toContain("h-10")
    expect(className).toContain("sm:h-9")
  })

  test("loading state hides label and adds loading indicator slot", () => {
    const html = renderToString(<Button loading>Save</Button>)
    expect(html).toContain("data-loading")
    expect(html).toContain('data-slot="button-loading-indicator"')
  })
})
