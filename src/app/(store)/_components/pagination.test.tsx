import { describe, expect, test } from "bun:test"
import { pageList } from "./pagination"

/**
 * The page list is exported and tested as a plain function because it is where
 * the real logic lives — and because it used to sit inside a `useMemo` placed
 * BELOW an early `return null`. That made the hook count depend on
 * `totalPages`, so a list narrowing from several pages to one threw "Rendered
 * more hooks than during the previous render". There is no react-hooks plugin
 * in the lint config, and this component had no test, so nothing caught it.
 */
describe("pageList", () => {
  test("lists every page when they fit", () => {
    expect(pageList(1, 5)).toEqual([1, 2, 3, 4, 5])
    expect(pageList(3, 3)).toEqual([1, 2, 3])
  })

  test("collapses the tail when the cursor is near the start", () => {
    expect(pageList(2, 20)).toEqual([1, 2, 3, 4, null, 20])
  })

  test("collapses the head when the cursor is near the end", () => {
    expect(pageList(19, 20)).toEqual([1, null, 17, 18, 19, 20])
  })

  test("collapses both sides in the middle, keeping the neighbours", () => {
    expect(pageList(10, 20)).toEqual([1, null, 9, 10, 11, null, 20])
  })

  test("always includes the first and last page", () => {
    for (const current of [1, 2, 7, 13, 20]) {
      const pages = pageList(current, 20)
      expect(pages[0]).toBe(1)
      expect(pages.at(-1)).toBe(20)
    }
  })

  test("always contains the current page", () => {
    for (const current of [1, 4, 9, 15, 20]) {
      expect(pageList(current, 20)).toContain(current)
    }
  })

  test("never emits a page outside the range, or a duplicate", () => {
    for (let total = 1; total <= 12; total++) {
      for (let current = 1; current <= total; current++) {
        const nums = pageList(current, total).filter(p => p !== null)
        expect(nums.every(n => n >= 1 && n <= total)).toBe(true)
        expect(new Set(nums).size).toBe(nums.length)
      }
    }
  })
})
