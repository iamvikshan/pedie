import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { toastManager, anchoredToastManager } from "./toast"

describe("Toast", () => {
  test("exposes both toast managers", () => {
    // The imperative API our app code calls. An upstream overwrite that renamed
    // these would break every call site at once.
    expect(toastManager).toBeDefined()
    expect(anchoredToastManager).toBeDefined()
    expect(typeof toastManager.add).toBe("function")
  })

  /**
   * Same wormhole gate as Skeleton — see the long note there. Toast is the other
   * primitive whose `css` payload the sinkhole swallows, and it needs four
   * keyframes, not one.
   *
   * The odd/even pairs are identical on purpose and must BOTH exist: CSS will
   * not restart an animation that is already running under the same name, so
   * Toast alternates the name by index (`isEven ? …-even : …-odd`) to force the
   * success bounce / error shake to replay when a second toast lands on top of
   * the first. Port only one of each pair and every other toast is silently
   * inert.
   */
  test("all four replay animations are defined in globals.css", () => {
    const css = readFileSync("src/app/globals.css", "utf8")
    const source = readFileSync("src/components/ui/toast.tsx", "utf8")

    const used = new Set(
      [...source.matchAll(/animate-(toast-[a-z-]+)/g)].map(m => m[1]),
    )
    expect(used.size).toBe(4)

    for (const name of used) {
      expect(css).toContain(`--animate-${name}:`)
      expect(css).toContain(`@keyframes ${name}`)
    }
  })
})
