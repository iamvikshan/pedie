import { describe, expect, test } from "bun:test"
import { buttonVariants } from "./button-variants"

/**
 * These live here rather than in `button.test.tsx` for a reason: this module
 * exists so Server Components can call `buttonVariants()` at all. `button.tsx`
 * is `"use client"`, and Next marks every export of a client module as a client
 * reference, so calling it from the server throws at request time — which is how
 * `not-found.tsx`, the checkout layout and nine other server components broke
 * when we adopted coss's Button.
 *
 * A unit test cannot reproduce an RSC boundary error, so what it CAN do is keep
 * the server-safe entry point alive: if a future `shadcn add @coss/button
 * --overwrite` restores the inline `cva` and deletes this module, these tests
 * stop resolving and say so.
 */
describe("buttonVariants (server-safe)", () => {
  test("is callable without importing the client component", () => {
    expect(typeof buttonVariants).toBe("function")
    expect(buttonVariants()).toBeString()
  })

  test("control radius is driven by the --radius token seam", () => {
    // `rounded-lg` is the seam, NOT a magic number: globals.css maps
    // `--radius-lg` to `--radius`, so this class is how Pedie's 16px control
    // radius (DESIGN.md `radius.base`) reaches every coss control. If an
    // overwrite moves the base off `-lg`, the radius contract silently detaches
    // from the token and controls fall back to Tailwind's stock 8px.
    expect(buttonVariants()).toContain("rounded-lg")
  })

  test("every documented variant and size resolves to a distinct class string", () => {
    // Cheap insurance against an upstream overwrite quietly dropping a variant:
    // cva falls back to the base string for an unknown key, so a removed
    // variant collapses onto its neighbours instead of throwing. That is exactly
    // how coss's removal of the old `shape` variant slipped through review.
    const variants = [
      "default",
      "secondary",
      "outline",
      "ghost",
      "link",
      "destructive",
      "destructive-outline",
    ] as const
    expect(
      new Set(variants.map(v => buttonVariants({ variant: v }))).size,
    ).toBe(variants.length)

    const sizes = [
      "default",
      "xs",
      "sm",
      "lg",
      "xl",
      "icon",
      "icon-sm",
    ] as const
    expect(new Set(sizes.map(s => buttonVariants({ size: s }))).size).toBe(
      sizes.length,
    )
  })
})
