import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToString } from "react-dom/server"
import { Skeleton } from "./skeleton"

describe("Skeleton", () => {
  test("passes className through and keeps the animation class", () => {
    const html = renderToString(<Skeleton className='h-4 w-32' />)
    expect(html).toContain("h-4")
    expect(html).toContain("w-32")
    expect(html).toContain("animate-skeleton")
  })

  test("a caller's radius overrides the base radius", () => {
    // Every converted loading surface passes its own shape — `rounded-full` for
    // avatars, `rounded-2xl`/`rounded-3xl` for cards — on top of the primitive's
    // base `rounded-sm`. That only works because `cn()` runs tailwind-merge: with
    // a plain string concat BOTH classes survive and stylesheet order decides,
    // which silently renders every avatar as a rounded square. Verified the hard
    // way in the browser, injecting the raw class string instead of going
    // through the component.
    const html = renderToString(<Skeleton className='size-12 rounded-full' />)
    expect(html).toContain("rounded-full")
    expect(html).not.toContain("rounded-sm")
  })

  /**
   * THE WORMHOLE GATE.
   *
   * components.json points the CLI's `tailwind.css` at the unimported
   * `shadcn-sinkhole.css` so an upstream install can never overwrite our
   * palette. That protection has a cost: registry items ship `cssVars` and
   * `css` payloads, and the sinkhole swallows those too — including keyframes a
   * primitive genuinely needs. Skeleton is the clearest case. It is a moving
   * gradient (`background-position` animating to `-200% 0`), so without
   * `--animate-skeleton` it renders as a flat block: type-clean, no error, no
   * shimmer.
   *
   * So this asserts the cross-file contract the wormhole breaks — the class the
   * component asks for has a token defined in globals.css. If someone re-runs
   * the CLI and forgets to port the payload, this fails instead of shipping a
   * dead animation.
   */
  test("every animation it references is defined in globals.css", () => {
    const css = readFileSync("src/app/globals.css", "utf8")
    const source = readFileSync("src/components/ui/skeleton.tsx", "utf8")

    const used = [...source.matchAll(/animate-([a-z][a-z0-9-]*)/g)].map(
      m => m[1],
    )
    expect(used).toContain("skeleton")

    for (const name of new Set(used)) {
      // Tailwind ships these; the rest have to come from our @theme block.
      if (["spin", "pulse", "bounce", "ping"].includes(name as string)) continue
      expect(css).toContain(`--animate-${name}:`)
      expect(css).toContain(`@keyframes ${name}`)
    }
  })
})
