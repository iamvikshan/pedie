"use client"

import { useCallback } from "react"
import { IconCheck } from "@tabler/icons-react"

export type Step = {
  key: string
  label: string
}

type StepIndicatorProps = {
  steps: Step[]
  currentIndex: number
  className?: string
  // When provided, reachable steps become buttons that call back with the
  // step index — used by checkout to let a shopper jump back to a completed
  // step. Omitted for read-only timelines (e.g. order status).
  onStepClick?: (index: number) => void
  isStepClickable?: (index: number) => boolean
}

export function StepIndicator({
  steps,
  currentIndex,
  className = "",
  onStepClick,
  isStepClickable,
}: StepIndicatorProps) {
  // One stable handler for every step; the index rides on data-index so we
  // never allocate a new closure per step (react-perf).
  const handleStepClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      onStepClick?.(Number(e.currentTarget.dataset.index))
    },
    [onStepClick],
  )

  return (
    <div className={`flex items-center justify-between ${className}`}>
      {steps.map((step, index) => {
        const reached = index <= currentIndex
        const clickable =
          Boolean(onStepClick) && (isStepClickable?.(index) ?? false)

        const dot = (
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors ${
              reached
                ? "bg-primary text-primary-foreground"
                : "bg-border text-muted-foreground"
            } ${clickable ? "group-hover:ring-2 group-hover:ring-primary/40" : ""}`}
          >
            {index < currentIndex ? (
              <IconCheck className='h-4 w-4' aria-hidden='true' />
            ) : (
              index + 1
            )}
          </div>
        )
        const label = (
          <span
            className={`mt-1 text-xs ${
              reached ? "text-foreground font-medium" : "text-muted-foreground"
            }`}
          >
            {step.label}
          </span>
        )

        return (
          <div key={step.key} className='flex flex-1 items-center'>
            {clickable ? (
              <button
                type='button'
                data-index={index}
                onClick={handleStepClick}
                className='group flex flex-col items-center transition-transform active:scale-95'
              >
                {dot}
                {label}
              </button>
            ) : (
              <div className='flex flex-col items-center'>
                {dot}
                {label}
              </div>
            )}
            {index < steps.length - 1 && (
              <div
                className={`mx-1 h-px flex-1 ${
                  index < currentIndex ? "bg-primary" : "bg-border"
                }`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
