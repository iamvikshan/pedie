"use client"

import { cn } from "@utils/cn"

type ControlIslandProps = {
  children: React.ReactNode
  className?: string
}

/**
 * A floating glass capsule that carries controls **over** content.
 *
 * Named for the Dynamic Island it apes, and deliberately not a "dock": a dock
 * is a persistent navigation surface, and this is a control cluster that
 * belongs to whatever it floats above. The previous `glass-dock` conflated
 * those two ideas plus a third (a glass circle around one avatar) because all
 * three *looked* alike in different contexts. They were never one abstraction,
 * and the component served none of them well.
 *
 * Glass is now overlay-only, and this is the overlay. Nothing that sits in the
 * document flow should reach for it.
 *
 * ALWAYS VISIBLE, QUIETLY. The hero pill used to be
 * `md:opacity-0 md:group-hover:opacity-100`, which had two defects.
 * `opacity-0` does not remove anything from the tab order, so a desktop
 * keyboard user tabbed through four controls they could not see. And the hero
 * autoplays on a 6s timer, which under WCAG 2.2.2 needs an available pause
 * mechanism — behind hover, that control exists for pointer users and
 * effectively does not for anyone else. So the island rests at reduced opacity
 * and comes up on `hover` OR `focus-within`: the artwork still leads, but the
 * controls are never a secret.
 *
 * `transition-opacity` only, deliberately. `disableTransitionOnChange` freezes
 * colour transitions during a theme swap, and adding one here would reintroduce
 * the stagger that fix removed.
 *
 * PRESENTATIONAL ON PURPOSE — no `role`, no `aria-label`. Its children already
 * carry the semantics: `CarouselIndicator` exposes a labelled group of its own
 * and `CarouselStatus` announces the position, so wrapping them in another
 * group would only add a redundant layer for assistive tech to walk through.
 */
export function ControlIsland({ children, className }: ControlIslandProps) {
  return (
    <div
      className={cn(
        "pointer-events-auto inline-flex items-center gap-1 rounded-full",
        // `glass-inverse` carries the scrim and its border. It also sets
        // `color` for plain text, but a ghost Button's `text-foreground` wins
        // by cascade (same specificity, later in Tailwind's utility output),
        // so controls MUST carry `text-glass-inverse-foreground` explicitly.
        // See hero-banner.tsx and the globals.css comment on glass-inverse.
        "glass-inverse px-2 py-1.5 shadow-lg",
        // Quiet at rest, full strength once the visitor engages by either
        // pointer or keyboard. `focus-within` is what makes the pause control
        // reachable without a mouse.
        "opacity-70 transition-opacity duration-300",
        "hover:opacity-100 focus-within:opacity-100",
        className,
      )}
      data-slot='control-island'
    >
      {children}
    </div>
  )
}
