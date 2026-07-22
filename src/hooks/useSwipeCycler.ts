"use client"

import { useCallback, useState } from "react"
import type { PanInfo } from "motion/react"

// Distance (px) or velocity past which a drag commits to a slide change.
// Mirrors the hero banner's swipe physics so cyclers feel identical.
const SWIPE_THRESHOLD = 50
const SWIPE_VELOCITY = 500

export type SwipeCycler = {
  index: number
  /** +1 when advancing, -1 when going back — feed to Framer variants. */
  direction: number
  next: () => void
  prev: () => void
  goTo: (index: number) => void
  reset: () => void
  handleDragEnd: (
    event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => void
}

/**
 * Headless index cycler with swipe intent, extracted from the home hero's
 * carousel logic so any horizontally-swipeable surface (hero slides, the bag's
 * sibling-unit picker) shares one implementation. Wraps around at both ends.
 */
export function useSwipeCycler(count: number): SwipeCycler {
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)

  const safeIndex = count > 0 ? index % count : 0

  const go = useCallback(
    (dir: "prev" | "next") => {
      if (count <= 0) return
      setDirection(dir === "next" ? 1 : -1)
      setIndex(prev =>
        dir === "next" ? (prev + 1) % count : (prev - 1 + count) % count,
      )
    },
    [count],
  )

  const next = useCallback(() => {
    go("next")
  }, [go])

  const prev = useCallback(() => {
    go("prev")
  }, [go])

  const goTo = useCallback(
    (target: number) => {
      setDirection(target > safeIndex ? 1 : -1)
      setIndex(target)
    },
    [safeIndex],
  )

  const reset = useCallback(() => {
    setIndex(0)
    setDirection(1)
  }, [])

  const handleDragEnd = useCallback(
    (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      const swipeLeft =
        info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -SWIPE_VELOCITY
      const swipeRight =
        info.offset.x > SWIPE_THRESHOLD || info.velocity.x > SWIPE_VELOCITY
      if (swipeLeft) next()
      else if (swipeRight) prev()
    },
    [next, prev],
  )

  return { index: safeIndex, direction, next, prev, goTo, reset, handleDragEnd }
}

// Shared Framer variants for horizontal swipe surfaces.
export const swipeVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? "12%" : "-12%",
    opacity: 0,
    scale: 0.98,
  }),
  center: { x: 0, opacity: 1, scale: 1 },
  exit: (direction: number) => ({
    x: direction > 0 ? "-12%" : "12%",
    opacity: 0,
    scale: 0.98,
  }),
}

export const SWIPE_TRANSITION = {
  duration: 0.35,
  ease: [0.16, 1, 0.3, 1] as const,
}
