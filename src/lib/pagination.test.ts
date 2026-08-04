import { describe, expect, test } from "bun:test"
import {
  MAX_PER_PAGE,
  balancedPageSizes,
  pageBounds,
  pageOfIndex,
} from "./pagination"

describe("balancedPageSizes", () => {
  test("a set that fits is one page", () => {
    expect(balancedPageSizes(1)).toEqual([1])
    expect(balancedPageSizes(5)).toEqual([5])
  })

  test("nothing to page is no pages", () => {
    expect(balancedPageSizes(0)).toEqual([])
    expect(balancedPageSizes(-3)).toEqual([])
  })

  /**
   * The whole point. A greedy walk gives 7 → 5 + 2, and that second page reads
   * as leftovers. Even halves make turning the page feel like the other half.
   */
  test("evens the pages out instead of leaving a stub", () => {
    expect(balancedPageSizes(6)).toEqual([3, 3])
    expect(balancedPageSizes(7)).toEqual([4, 3])
    expect(balancedPageSizes(9)).toEqual([5, 4])
    expect(balancedPageSizes(11)).toEqual([4, 4, 3])
    expect(balancedPageSizes(13)).toEqual([5, 4, 4])
    expect(balancedPageSizes(16)).toEqual([4, 4, 4, 4])
  })

  /**
   * Evening out fixes the page COUNT first, so it can only ever shrink pages.
   * If it could grow one past the cap the wall-of-cards this exists to prevent
   * would come back at some awkward n.
   */
  test("no page ever exceeds the cap, and none is empty", () => {
    for (let n = 1; n <= 200; n++) {
      const sizes = balancedPageSizes(n)
      expect(Math.max(...sizes)).toBeLessThanOrEqual(MAX_PER_PAGE)
      expect(Math.min(...sizes)).toBeGreaterThan(0)
    }
  })

  test("every item lands on exactly one page", () => {
    for (let n = 1; n <= 200; n++) {
      const sizes = balancedPageSizes(n)
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(n)
      expect(sizes.length).toBe(Math.ceil(n / MAX_PER_PAGE))
    }
  })

  /** Pages differ by at most one, which is what "balanced" has to mean. */
  test("pages differ by at most one", () => {
    for (let n = 1; n <= 200; n++) {
      const sizes = balancedPageSizes(n)
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
    }
  })
})

describe("pageBounds", () => {
  test("walks the pages without a gap or an overlap", () => {
    expect(pageBounds(7, 0)).toEqual({ start: 0, end: 4 })
    expect(pageBounds(7, 1)).toEqual({ start: 4, end: 7 })
    expect(pageBounds(13, 2)).toEqual({ start: 9, end: 13 })
  })

  /** A page number from stale state must not slice off the end of the set. */
  test("clamps a page number that is out of range", () => {
    expect(pageBounds(7, 99)).toEqual({ start: 4, end: 7 })
    expect(pageBounds(7, -5)).toEqual({ start: 0, end: 4 })
  })

  test("an empty set has empty bounds", () => {
    expect(pageBounds(0, 0)).toEqual({ start: 0, end: 0 })
  })
})

describe("pageOfIndex", () => {
  /**
   * So a surface can open on the page holding the offer the shopper is already
   * looking at. Opening on page one when their unit is on page two would make
   * them hunt for what they had.
   */
  test("finds the page holding a position", () => {
    expect(pageOfIndex(7, 0)).toBe(0)
    expect(pageOfIndex(7, 3)).toBe(0)
    expect(pageOfIndex(7, 4)).toBe(1)
    expect(pageOfIndex(7, 6)).toBe(1)
  })

  test("agrees with pageBounds for every position", () => {
    for (const n of [1, 5, 6, 7, 11, 13, 16, 23]) {
      for (let i = 0; i < n; i++) {
        const { start, end } = pageBounds(n, pageOfIndex(n, i))
        expect(i).toBeGreaterThanOrEqual(start)
        expect(i).toBeLessThan(end)
      }
    }
  })

  test("a position past the end clamps to the last page", () => {
    expect(pageOfIndex(7, 99)).toBe(1)
  })
})
