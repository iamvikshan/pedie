import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Badge, badgeVariants } from "./badge"

describe("Badge", () => {
  test("renders its children", () => {
    expect(renderToString(<Badge>Refurbished</Badge>)).toContain("Refurbished")
  })

  /**
   * THE TOKEN-SEMANTICS GATE.
   *
   * coss splits its tones two ways, and the split is what our token values have
   * to satisfy:
   *   solid  — `bg-destructive text-white`  (contrast is hardcoded upstream)
   *   tinted — `bg-success/8 text-success-foreground`
   *
   * So `--color-X-foreground` must be a READABLE TEXT SHADE OF X, not the
   * contrast colour for the solid fill. Under the stock shadcn reading those
   * tokens were `#ffffff` / near-black, which rendered every tinted tone as a
   * blank chip: white on an 8% red tint over white, and `#06210a` on a 16% green
   * tint over black. See the semantic note in globals.css.
   *
   * Contrast itself is a CSS concern and cannot be asserted here — happy-dom has
   * no compiled stylesheet, so `getComputedStyle` will not resolve a Tailwind
   * class. What this test CAN do is pin the pairing that creates the
   * requirement, so that if an upstream overwrite changes how tones are built,
   * this fails and sends the next reader to the token contract instead of
   * letting an unreadable badge ship.
   */
  test("tinted tones pair a tint fill with the matching -foreground text token", () => {
    for (const tone of ["success", "warning", "info"] as const) {
      const cls = badgeVariants({ variant: tone })
      expect(cls).toContain(`bg-${tone}/`)
      expect(cls).toContain(`text-${tone}-foreground`)
    }
    // `error` is the tinted destructive tone; `destructive` is the solid one.
    expect(badgeVariants({ variant: "error" })).toContain("bg-destructive/")
    expect(badgeVariants({ variant: "error" })).toContain(
      "text-destructive-foreground",
    )
  })

  test("the solid destructive tone carries its own contrast colour", () => {
    // Deliberately NOT `text-destructive-foreground` — upstream hardcodes white
    // here, which is exactly why `-foreground` is free to mean "readable red".
    const cls = badgeVariants({ variant: "destructive" })
    expect(cls).toContain("bg-destructive")
    expect(cls).toContain("text-white")
    expect(cls).not.toContain("text-destructive-foreground")
  })

  test("every documented tone resolves to a distinct class string", () => {
    const tones = [
      "default",
      "secondary",
      "outline",
      "destructive",
      "error",
      "success",
      "warning",
      "info",
    ] as const
    const rendered = tones.map(t => badgeVariants({ variant: t }))
    expect(new Set(rendered).size).toBe(tones.length)
  })
})
