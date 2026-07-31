import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Kbd } from "./kbd"

describe("Kbd", () => {
  test("renders the key it represents inside a <kbd>", () => {
    const html = renderToString(<Kbd>⌘K</Kbd>)
    expect(html).toContain("⌘K")
    // The element matters: `<kbd>` is what tells assistive tech this is keyboard
    // input rather than decorative text.
    expect(html).toContain("<kbd")
  })
})
