"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"
import { Button } from "@components/ui/button"
import { cn } from "@utils/cn"

type CarouselContextValue = {
  index: number
  count: number
  goTo: (i: number) => void
  next: () => void
  prev: () => void
  isPlaying: boolean
  togglePlaying: () => void
  canAutoplay: boolean
  trackRef: React.RefObject<HTMLDivElement | null>
}

const CarouselContext = createContext<CarouselContextValue | null>(null)

/** Throws rather than silently no-oping, so a misplaced control is obvious. */
export function useCarousel(): CarouselContextValue {
  const ctx = useContext(CarouselContext)
  if (!ctx) {
    throw new Error("Carousel parts must be rendered inside <Carousel>.")
  }
  return ctx
}

type CarouselProps = {
  count: number
  children: React.ReactNode
  /** Advance on a timer. Ignored when the visitor asks for reduced motion. */
  autoplay?: boolean
  intervalMs?: number
  label?: string
  className?: string
}

/**
 * The scroll-snap track every carousel here is built on.
 *
 * Scroll-snap rather than a JS drag: touch swipe, trackpad flick, momentum and
 * rubber-banding are then the platform's job, and they behave the way the OS
 * behaves rather than the way a gesture library approximates it. The index is
 * READ from scroll position instead of being the source of truth, so a swipe and
 * a button press cannot disagree about which slide is showing.
 *
 * Only two controls attach to this — `CarouselNav` and `CarouselIndicator` —
 * and neither is rendered here, because placement is what differs between
 * consumers: the hero floats them in a glass pill over the artwork, while the
 * bag and PDP sibling pickers sit them inline where an overlay would collide
 * with the content.
 */
export function Carousel({
  count,
  children,
  autoplay = false,
  intervalMs = 6000,
  label = "Carousel",
  className,
}: CarouselProps) {
  const [index, setIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(autoplay)
  const [reducedMotion, setReducedMotion] = useState(false)
  const trackRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => {
      setReducedMotion(mq.matches)
    }
    sync()
    mq.addEventListener("change", sync)
    return () => {
      mq.removeEventListener("change", sync)
    }
  }, [])

  // Autoplay is a moving element that steals attention, so "reduce motion" must
  // stop it outright rather than merely shortening the transition.
  const canAutoplay = autoplay && !reducedMotion

  const goTo = useCallback((i: number) => {
    const track = trackRef.current
    if (!track) {
      setIndex(i)
      return
    }
    const child = track.children[i]
    if (child instanceof HTMLElement) {
      track.scrollTo({ left: child.offsetLeft - track.offsetLeft })
    }
    setIndex(i)
  }, [])

  const next = useCallback(() => {
    goTo((index + 1) % count)
  }, [goTo, index, count])

  const prev = useCallback(() => {
    goTo((index - 1 + count) % count)
  }, [goTo, index, count])

  const togglePlaying = useCallback(() => {
    setIsPlaying(p => !p)
  }, [])

  /**
   * Hold the slideshow while the visitor is engaging with it, by pointer or by
   * keyboard, and only resume if WE were the ones who paused it. `wasPlaying`
   * is what keeps a manual pause sticky: without it, leaving the carousel
   * would restart a slideshow the visitor deliberately stopped.
   */
  const wasAutoPaused = useRef(false)

  const pause = useCallback(() => {
    if (canAutoplay && isPlaying) {
      wasAutoPaused.current = true
      setIsPlaying(false)
    }
  }, [canAutoplay, isPlaying])

  const resume = useCallback(() => {
    if (wasAutoPaused.current) {
      wasAutoPaused.current = false
      setIsPlaying(true)
    }
  }, [])

  // Scroll is the source of truth: whichever slide is nearest the track's left
  // edge IS the active one, however it got there.
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const children = [...track.children].filter(
          (c): c is HTMLElement => c instanceof HTMLElement,
        )
        let nearest = 0
        let best = Number.POSITIVE_INFINITY
        for (const [i, c] of children.entries()) {
          const d = Math.abs(c.offsetLeft - track.offsetLeft - track.scrollLeft)
          if (d < best) {
            best = d
            nearest = i
          }
        }
        setIndex(nearest)
      })
    }
    track.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      track.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(frame)
    }
  }, [count])

  useEffect(() => {
    if (!canAutoplay || !isPlaying || count <= 1) return
    const id = setInterval(next, intervalMs)
    return () => {
      clearInterval(id)
    }
  }, [canAutoplay, isPlaying, count, intervalMs, next])

  const value = useMemo<CarouselContextValue>(
    () => ({
      index,
      count,
      goTo,
      next,
      prev,
      isPlaying,
      togglePlaying,
      canAutoplay,
      trackRef,
    }),
    [index, count, goTo, next, prev, isPlaying, togglePlaying, canAutoplay],
  )

  // Focus boundary check: only pause/resume when focus ENTERS or LEAVES the
  // carousel, not when it moves between descendants.
  //
  // `onFocusCapture`/`onBlurCapture` fire on every internal transfer — tabbing
  // from prev to pause fires blur then focus. The blur calls `resume()` (which
  // has no stale state — its deps are `[]` and it reads only the ref). The
  // trailing `pause()` then runs but sees `isPlaying === false` from the
  // closure captured BEFORE the `resume` state batch settles, so it declines to
  // re-pause, and the slideshow restarts. `onFocus`/`onBlur` with a
  // `relatedTarget` boundary check avoids the problem entirely: they only fire
  // when the counterpart is outside `currentTarget` (the section).
  const handleFocus = useCallback(
    (e: React.FocusEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) pause()
    },
    [pause],
  )

  const handleBlur = useCallback(
    (e: React.FocusEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) resume()
    },
    [resume],
  )

  return (
    <CarouselContext.Provider value={value}>
      {/* INTENTIONAL: the carousel root needs pointer and focus handlers to
          pause autoplay when the visitor engages with it. A section with
          aria-roledescription=carousel is the WAI-ARIA carousel pattern, and
          the events never make it focusable — they observe descendants. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <section
        aria-roledescription='carousel'
        aria-label={label}
        onPointerEnter={pause}
        onPointerLeave={resume}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className={cn("relative", className)}
        data-slot='carousel'
      >
        {children}
      </section>
    </CarouselContext.Provider>
  )
}

/** The scrolling track. Autoplay pausing is handled by the root, not here. */
export function CarouselTrack({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const { trackRef } = useCarousel()

  return (
    <div
      ref={trackRef}
      className={cn(
        "flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain hide-scrollbar",
        // The transition. Scroll-snap moves the track, so smooth scrolling IS
        // the slide animation — there is nothing to choreograph on top, and
        // layering `motion` over it would fight the scroll position the index
        // is read from. `motion-reduce:scroll-auto` makes the jump instant for
        // a visitor who asked for less movement.
        "scroll-smooth motion-reduce:scroll-auto",
        className,
      )}
      data-slot='carousel-track'
    >
      {children}
    </div>
  )
}

export function CarouselItem({
  children,
  className,
  peek = false,
}: {
  children: React.ReactNode
  className?: string
  /**
   * Narrow the item so the next one's edge shows past it.
   *
   * Peek is the strongest "there is more" affordance there is, because it is
   * CONTENT rather than a symbol: arrows and dots tell you more exists, a
   * visible card edge shows you what. In the pickers it doubles as the stack
   * cue, which is why `product-stack` no longer fakes depth with ghost divs.
   *
   * Full-bleed slides (the hero) leave this off — there is nothing beside a
   * slide to reveal.
   */
  peek?: boolean
}) {
  return (
    <div
      className={cn(
        "min-w-0 shrink-0 snap-start",
        // `last:snap-end` is REQUIRED with peek, not decorative. A narrowed
        // item can never reach `snap-start` at maximum scroll — it falls short
        // by exactly the peek amount — so under `snap-mandatory` the browser
        // refuses to rest there and the final item becomes unreachable.
        // Aligning the last one to the end gives it a snap position that does
        // exist, and the index reader still resolves it correctly because it
        // is much nearer the left edge than its predecessor.
        peek ? "w-[88%] last:snap-end" : "w-full",
        className,
      )}
      data-slot='carousel-item'
    >
      {children}
    </div>
  )
}

/**
 * A single step control. `CarouselPrev`/`CarouselNext` are separate exports
 * because the two real layouts place them differently: the sibling pickers
 * FLANK the card (button, card, button) while the hero groups them. A component
 * that always rendered the pair together could only serve one of those.
 */
function StepButton({
  direction,
  className,
  size = "icon-sm",
  variant = "outline",
}: {
  direction: "prev" | "next"
  className?: string
  size?: "icon-xs" | "icon-sm" | "icon" | "icon-lg"
  variant?: "outline" | "ghost" | "secondary"
}) {
  const { next, prev, count } = useCarousel()
  if (count <= 1) return null

  const isPrev = direction === "prev"
  return (
    <Button
      variant={variant}
      size={size}
      onClick={isPrev ? prev : next}
      aria-label={isPrev ? "Previous slide" : "Next slide"}
      className={cn("shrink-0 rounded-full", className)}
    >
      {isPrev ? <IconChevronLeft /> : <IconChevronRight />}
    </Button>
  )
}

export function CarouselPrev(
  props: Omit<React.ComponentProps<typeof StepButton>, "direction">,
) {
  return <StepButton direction='prev' {...props} />
}

export function CarouselNext(
  props: Omit<React.ComponentProps<typeof StepButton>, "direction">,
) {
  return <StepButton direction='next' {...props} />
}

/**
 * Announces the position to assistive tech. The arrows alone never say where
 * you landed, and it is a separate export because a layout that flanks the card
 * has no single place to hang it off.
 */
export function CarouselStatus() {
  const { index, count } = useCarousel()
  if (count <= 1) return null
  return (
    <span aria-live='polite' className='sr-only'>
      Slide {index + 1} of {count}
    </span>
  )
}

/** The two step controls together, for layouts that group them. */
export function CarouselNav({
  className,
  size = "icon-sm",
  variant = "outline",
}: {
  className?: string
  size?: "icon-xs" | "icon-sm" | "icon" | "icon-lg"
  variant?: "outline" | "ghost" | "secondary"
}) {
  const { count } = useCarousel()
  if (count <= 1) return null

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <CarouselPrev size={size} variant={variant} />
      <CarouselNext size={size} variant={variant} />
      <CarouselStatus />
    </div>
  )
}
