"use client"

import { useCallback } from "react"
import { cn } from "@utils/cn"

type CarouselIndicatorProps = {
  count: number
  activeIndex: number
  /** Omit to render a read-only indicator with no controls. */
  onSelect?: (index: number) => void
  /** Names the group for assistive tech, e.g. "Featured deals". */
  label?: string
  /** `contrast` inverts to white for use over imagery. */
  tone?: "default" | "contrast"
  /**
   * Indices where a new segment begins, for a track carrying more than one kind
   * of item. Each gets a wider gap and everything from the FIRST seam on takes
   * the outlined fill, so the split is visible in the control row whichever
   * item is showing.
   *
   * A bag stack has one seam, owned to available. A product page has one per
   * destination — in stock, preorder, sold elsewhere — because a shopper has to
   * see which group they are in before they act on a card.
   */
  seams?: readonly number[]
  /** Accessible name for a dot. Defaults to "Go to slide N". */
  dotLabel?: (index: number) => string
  className?: string
}

/**
 * The iOS home-screen page indicator: small dots, and the active one stretches
 * into a dash.
 *
 * One of the two controls EVERY carousel needs (the other is prev/next). It is
 * deliberately placement-agnostic — the hero puts it inside a floating glass
 * pill over the artwork, while the bag drawer and PDP sibling pickers sit it
 * inline below the track, where an overlay would collide with the content. That
 * is a `className` decision, not a variant here.
 */
export function CarouselIndicator({
  count,
  activeIndex,
  onSelect,
  label = "Slides",
  tone = "default",
  seams,
  dotLabel,
  className,
}: CarouselIndicatorProps) {
  if (count <= 1) return null

  return (
    <div
      // INTENTIONAL: `role='group'` is the ARIA pattern for a named set of
      // controls — the dots read as one pager, and the test contracts on the
      // group name. None of the tags this rule prefers (fieldset, hgroup)
      // fit a control pager, and the read-only indicator has no controls.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role='group'
      aria-label={label}
      className={cn("flex items-center gap-1.5", className)}
      data-slot='carousel-indicator'
    >
      {Array.from({ length: count }, (_, i) => (
        <Dot
          key={i}
          index={i}
          isActive={i === activeIndex}
          tone={tone}
          isBeyondSeam={
            seams !== undefined && seams.length > 0 && i >= (seams[0] ?? 0)
          }
          isSeam={seams?.includes(i) ?? false}
          {...(dotLabel ? { label: dotLabel(i) } : {})}
          {...(onSelect ? { onSelect } : {})}
        />
      ))}
    </div>
  )
}

function Dot({
  index,
  isActive,
  tone,
  isBeyondSeam = false,
  isSeam = false,
  label,
  onSelect,
}: {
  index: number
  isActive: boolean
  tone: "default" | "contrast"
  isBeyondSeam?: boolean
  isSeam?: boolean
  label?: string
  onSelect?: (index: number) => void
}) {
  const handleClick = useCallback(() => {
    onSelect?.(index)
  }, [onSelect, index])

  const pip = cn(
    "block h-1.5 rounded-full transition-[width,background-color] duration-300 ease-out",
    isActive ? "w-4 md:w-6" : "w-1.5",
    tone === "contrast"
      ? isActive
        ? "bg-white"
        : "bg-white/40"
      : isBeyondSeam
        ? // Outlined rather than filled, matching the cards these dots point
          // at. An active dot past the seam still has to read as active, so it
          // keeps the ring and takes a tint rather than going hollow.
          isActive
          ? "bg-primary/60 ring-1 ring-primary/50"
          : "bg-transparent ring-1 ring-foreground/25"
        : isActive
          ? "bg-foreground"
          : "bg-foreground/30",
  )

  // The seam itself: a wider gap before the first dot of the second segment.
  const seamGap = isSeam ? "ml-2.5" : undefined

  // Read-only: nothing to press, so it is decoration and stays out of the a11y
  // tree — the active slide is announced by the track itself.
  if (!onSelect) {
    return <span aria-hidden='true' className={cn(pip, seamGap)} />
  }

  return (
    // NOT a `Button`. A pip is 6px tall, and coss's Button sizes are
    // `h-9 sm:h-8` style pairs — `cn("h-9 sm:h-8", "h-auto")` resolves to
    // `sm:h-8 h-auto`, because tailwind-merge treats a responsive variant as a
    // separate group. So ANY height override is silently ignored from 640px up,
    // and the smallest icon size (`icon-xs`, 28px) is still four times too tall.
    // The same trap is what locks the offer-stack rows and overlaps their text.
    //
    // The padding is the touch target: 6px of visible pip with ~24px of pressable
    // area around it, pulled back out of the layout by the negative margin so the
    // dots still read as a tight iOS-style row.
    // INTENTIONAL: Button cannot be resized below its height pair — cn("h-9
    // sm:h-8", "h-auto") drops the override from 640px up — so the primitive
    // renders a 6px pip four times too tall. Documented above.
    // oxlint-disable-next-line react/forbid-elements
    <button
      type='button'
      onClick={handleClick}
      aria-label={label ?? `Go to slide ${(index + 1).toString()}`}
      aria-current={isActive ? "true" : undefined}
      className={cn(
        "-m-2 cursor-pointer rounded-full p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        isSeam && "ml-0.5",
      )}
    >
      <span className={pip} />
    </button>
  )
}
