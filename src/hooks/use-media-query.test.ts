import { describe, expect, test, beforeEach, afterEach } from "bun:test"

/**
 * This hook is vendored from the coss registry and replaced our own
 * `useMediaQuery`. It is worth testing because it is not a thin wrapper: it
 * resolves Tailwind-style breakpoint tokens into real media query strings, and
 * an off-by-one there is invisible until a layout breaks at exactly one width.
 *
 * It also fixed a real bug. Ours used `useState` + `useEffect`, so the first
 * render always returned `false` and corrected itself after mount — a
 * hydration flash on anything width-dependent. This one uses
 * `useSyncExternalStore`, which reads the true value during render.
 */
type Listener = () => void

let queries: string[] = []
let matchValue = false
const listeners = new Set<Listener>()

const originalMatchMedia = globalThis.window.matchMedia

beforeEach(() => {
  queries = []
  listeners.clear()
  matchValue = false
  // @ts-expect-error TS2322 the stub is not assignable to MediaQueryList
  // INTENTIONAL: the stub implements only the surface useMediaQuery touches —
  // matches, media, addEventListener, removeEventListener. Widening it to a
  // full MediaQueryList would add members the test never exercises.
  globalThis.window.matchMedia = (q: string) => {
    queries.push(q)
    return {
      matches: matchValue,
      media: q,
      addEventListener: (_: string, cb: Listener) => listeners.add(cb),
      removeEventListener: (_: string, cb: Listener) => listeners.delete(cb),
    }
  }
})

afterEach(() => {
  globalThis.window.matchMedia = originalMatchMedia
})

describe("use-media-query", () => {
  test("resolves a min-width breakpoint token", async () => {
    const { useMediaQuery } = await import("./use-media-query")
    const { renderHook } = await import("@testing-library/react")
    renderHook(() => useMediaQuery("md"))
    // 768 is Tailwind's stock `md`. If this number and the CSS breakpoint ever
    // disagree, JS and classes flip at different widths.
    expect(queries).toContain("(min-width: 768px)")
  })

  test("a max- token subtracts a pixel so the ranges cannot both match", async () => {
    const { useMediaQuery } = await import("./use-media-query")
    const { renderHook } = await import("@testing-library/react")
    renderHook(() => useMediaQuery("max-md"))
    // 767, not 768 — otherwise `md` and `max-md` are both true at exactly 768px
    // and a layout can satisfy two mutually exclusive branches.
    expect(queries).toContain("(max-width: 767px)")
  })

  test("useIsMobile is the max-md range", async () => {
    const { useIsMobile } = await import("./use-media-query")
    const { renderHook } = await import("@testing-library/react")
    renderHook(() => useIsMobile())
    expect(queries).toContain("(max-width: 767px)")
  })

  test("an explicit media string is passed through untouched", async () => {
    const { useMediaQuery } = await import("./use-media-query")
    const { renderHook } = await import("@testing-library/react")
    renderHook(() => useMediaQuery("(orientation: landscape)"))
    expect(queries).toContain("(orientation: landscape)")
  })

  test("reads the real value on the first render, with no false-then-correct flash", async () => {
    const { useMediaQuery } = await import("./use-media-query")
    const { renderHook } = await import("@testing-library/react")
    matchValue = true
    const { result } = renderHook(() => useMediaQuery("md"))
    // The bug in the hook this replaced: it would report false here and only
    // become true after an effect ran.
    expect(result.current).toBe(true)
  })
})
