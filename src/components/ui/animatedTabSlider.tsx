'use client'

import { motion, useReducedMotion } from 'motion/react'

export interface TabOption {
  id: string
  label: string
}

export interface AnimatedTabSliderProps {
  tabs: TabOption[]
  activeTabId: string
  onTabChange: (id: string) => void
  className?: string
}

/**
 * A Framer Motion-powered sliding pill tab switcher.
 * Dynamically supports any number of tabs.
 */
export function AnimatedTabSlider({
  tabs,
  activeTabId,
  onTabChange,
  className = '',
}: AnimatedTabSliderProps) {
  const activeIndex = tabs.findIndex(tab => tab.id === activeTabId)

  // Failsafe in case the activeTabId doesn't match any tab
  const safeActiveIndex = activeIndex >= 0 ? activeIndex : 0

  const shouldReduceMotion = useReducedMotion()

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let nextIndex = activeIndex

    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = (safeActiveIndex + 1) % tabs.length
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = (safeActiveIndex - 1 + tabs.length) % tabs.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = tabs.length - 1
        break
      default:
        return
    }

    e.preventDefault()
    const targetTab = tabs[nextIndex]
    if (targetTab) {
      onTabChange(targetTab.id)
      // Shift focus programmatically to the newly selected tab button
      setTimeout(() => {
        const targetBtn = document.getElementById(`tab-${targetTab.id}`)
        targetBtn?.focus()
      }, 0)
    }
  }

  return (
    <div
      role='tablist'
      onKeyDown={handleKeyDown}
      className={`relative grid rounded-full border border-border/50 bg-surface-variant p-1.5 ${className}`}
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map(tab => {
        const isActive = activeTabId === tab.id
        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            role='tab'
            aria-selected={isActive}
            aria-controls={`panel-${tab.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onTabChange(tab.id)}
            className={`relative z-10 rounded-full py-2.5 text-sm font-semibold transition-colors ${
              isActive ? 'text-surface' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        )
      })}

      {/* Animated Tab Background - Dynamically calculates width and position */}
      {shouldReduceMotion ? (
        <div
          className='absolute inset-y-1.5 rounded-full bg-ink shadow-sm'
          style={{
            width: `calc((100% - 12px) / ${tabs.length})`, // 12px accounts for the 1.5 padding (6px) on each side
            left: `calc(6px + ((100% - 12px) / ${tabs.length}) * ${safeActiveIndex})`,
          }}
        />
      ) : (
        <motion.div
          layout
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className='absolute inset-y-1.5 rounded-full bg-ink shadow-sm'
          style={{
            width: `calc((100% - 12px) / ${tabs.length})`, // 12px accounts for the 1.5 padding (6px) on each side
            left: `calc(6px + ((100% - 12px) / ${tabs.length}) * ${safeActiveIndex})`,
          }}
        />
      )}
    </div>
  )
}
