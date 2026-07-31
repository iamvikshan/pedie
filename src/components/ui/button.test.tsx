import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Button } from "./button"

/**
 * Gates the Button contract, not its cosmetics.
 *
 * The previous version of this file asserted literal radius classes
 * (`rounded-xl`, `rounded-md`) and a `shape` prop. It did catch coss's removal
 * of `shape` — the only reason that regression surfaced at all — but asserting
 * "this component contains this utility" breaks on every legitimate restyle
 * while proving nothing about behaviour. It also encoded a stale claim
 * ("size='lg' has 44px height matching inputs"): coss's `lg` is `h-10`, and its
 * inputs sit on half steps (`h-9.5`), so buttons and inputs are deliberately
 * not the same height. These tests assert what a caller actually depends on.
 */
// Variant-table and radius-seam assertions live in button-variants.test.ts,
// alongside the server-safe module that owns them.
describe("Button", () => {
  test("renders its children", () => {
    expect(renderToString(<Button>Add to bag</Button>)).toContain("Add to bag")
  })

  test("loading disables the button and shows a spinner without dropping the label", () => {
    const html = renderToString(<Button loading>Add to bag</Button>)
    // Disabled for pointers AND for assistive tech.
    expect(html).toContain("disabled")
    expect(html).toContain('aria-disabled="true"')
    // The state hook the base styles key off (`data-loading:text-transparent`).
    expect(html).toContain("data-loading")
    expect(html).toContain('data-slot="button-loading-indicator"')
    // The label must stay in the DOM: it is hidden with `text-transparent`, not
    // unmounted, so the accessible name survives the pending state.
    expect(html).toContain("Add to bag")
  })

  test("loading wins over an explicit disabled={false}", () => {
    // `loading` is the stronger signal — an in-flight action must not stay
    // clickable just because the caller passed disabled={false}.
    const html = renderToString(
      <Button loading disabled={false}>
        Pay
      </Button>,
    )
    expect(html).toContain("disabled")
  })
})
