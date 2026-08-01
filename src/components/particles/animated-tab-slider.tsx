"use client"
import React, { useCallback } from "react"
import { motion } from "motion/react"
import { springTransition } from "@lib/motion"

export type TabOption = {
  id: string
  label: string
}

export type AnimatedTabSliderProps = {
  options: TabOption[]
  activeId: string
  onChange: (id: string) => void
  layoutId?: string
  className?: string
}

type TabButtonProps = {
  opt: TabOption
  isActive: boolean
  isFullWidth: boolean
  resolvedLayoutId: string
  onChange: (id: string) => void
}

function TabButton({
  opt,
  isActive,
  isFullWidth,
  resolvedLayoutId,
  onChange,
}: TabButtonProps) {
  const handleClick = useCallback(() => {
    onChange(opt.id)
  }, [onChange, opt.id])

  // KNOWN IMPOSTER, SCHEDULED FOR REPLACEMENT — do not "fix" this by swapping in
  // `Button`. This whole file reimplements a Tabs primitive: it hand-rolls the
  // roving tabindex, the arrow/Home/End key handling, the `setTimeout` focus
  // hand-off and the aria-controls wiring that `@coss/tabs` (Base UI Tabs) gives
  // for free, including `Tabs.Indicator` for the sliding highlight this uses
  // `motion` `layoutId` for. It also builds classNames by string concatenation,
  // so it bypasses `cn`/tailwind-merge and cannot resolve conflicting utilities.
  //
  // It moved here from `components/ui/slider.tsx`, where it was squatting on a
  // primitive's filename — `shadcn add @coss/slider` would have silently
  // overwritten it. Leaving the reserved folder is what exposed it to the
  // imposter law, and the rule is right. Replacing it with a Tabs-based PillDock
  // particle is tracked in openwiki/architecture/shadcn-migration.md
  // (§Deferments); a partial `<button>`→`Button` swap would just churn the
  // visuals of both consumers for work that gets deleted.
  return (
    // INTENTIONAL: scheduled debt, not an oversight — this particle is slated
    // for replacement by coss Tabs (shadcn-migration.md, Deferments), so a
    // partial button-to-Button swap would churn both consumers for nothing.
    // oxlint-disable-next-line react/forbid-elements
    <button
      id={`tab-${opt.id}`}
      role='tab'
      aria-selected={isActive}
      aria-controls={`panel-${opt.id}`}
      tabIndex={isActive ? 0 : -1}
      type='button'
      onClick={handleClick}
      className={`relative z-10 ${isFullWidth ? "flex-1" : "flex-shrink-0"} rounded-full px-5 py-2 text-sm font-semibold transition-colors duration-200 active:scale-95 ${isActive ? "text-background" : "text-muted-foreground hover:text-foreground"}`}
    >
      {opt.label}
      {isActive && (
        <motion.div
          layoutId={resolvedLayoutId}
          className='absolute inset-0 -z-10 rounded-full bg-foreground shadow-sm'
          transition={springTransition}
        />
      )}
    </button>
  )
}

export function AnimatedTabSlider({
  options,
  activeId,
  onChange,
  layoutId,
  className = "",
}: AnimatedTabSliderProps) {
  const generatedId = React.useId()
  const resolvedLayoutId = layoutId ?? `tab-slider-bg-${generatedId}`
  const hasWidthClass = /\bw-\S+/.test(className)
  const isFullWidth = className.includes("w-full")

  const activeIndex = options.findIndex(opt => opt.id === activeId)
  const safeActiveIndex = activeIndex >= 0 ? activeIndex : 0

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      let nextIndex = activeIndex

      switch (e.key) {
        case "ArrowRight":
        case "ArrowDown":
          nextIndex = (safeActiveIndex + 1) % options.length
          break
        case "ArrowLeft":
        case "ArrowUp":
          nextIndex = (safeActiveIndex - 1 + options.length) % options.length
          break
        case "Home":
          nextIndex = 0
          break
        case "End":
          nextIndex = options.length - 1
          break
        default:
          return
      }

      e.preventDefault()
      const targetOpt = options[nextIndex]
      if (targetOpt) {
        onChange(targetOpt.id)
        setTimeout(() => {
          const targetBtn = document.getElementById(`tab-${targetOpt.id}`)
          targetBtn?.focus()
        }, 0)
      }
    },
    [activeIndex, safeActiveIndex, options, onChange],
  )

  return (
    <div
      role='tablist'
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className={`relative flex gap-1 rounded-full bg-muted/50 p-1 ${hasWidthClass ? "" : "w-fit"} max-w-full overflow-x-auto hide-scrollbar ${className}`}
    >
      {options.map(opt => (
        <TabButton
          key={opt.id}
          opt={opt}
          isActive={opt.id === activeId}
          isFullWidth={isFullWidth}
          resolvedLayoutId={resolvedLayoutId}
          onChange={onChange}
        />
      ))}
    </div>
  )
}
