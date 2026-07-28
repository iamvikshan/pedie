import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Button, buttonVariants } from "./button"

describe("Button Primitive", () => {
  test("renders default button with rounded-xl Maia radius", () => {
    const html = renderToString(<Button>Click me</Button>)
    expect(html).toContain("rounded-xl")
  })

  test("renders pill shape when shape='pill'", () => {
    const html = renderToString(<Button shape='pill'>Pill CTA</Button>)
    expect(html).toContain("rounded-full")
  })

  test("renders square shape when shape='square'", () => {
    const html = renderToString(<Button shape='square'>Dense</Button>)
    expect(html).toContain("rounded-md")
  })

  test("size='lg' has 44px height matching inputs (h-11)", () => {
    const className = buttonVariants({ size: "lg" })
    expect(className).toContain("h-11")
  })
})
