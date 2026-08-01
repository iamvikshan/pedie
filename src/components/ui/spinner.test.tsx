import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Spinner } from "./spinner"

describe("Spinner", () => {
  test("announces itself to assistive tech", () => {
    // Button renders this while `loading`, so the role and label are the only
    // signal a screen reader gets that an action is in flight.
    const html = renderToString(<Spinner />)
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-label="Loading"')
  })

  test("spins and accepts a className", () => {
    const html = renderToString(<Spinner className='size-6' />)
    expect(html).toContain("animate-spin")
    expect(html).toContain("size-6")
  })
})
