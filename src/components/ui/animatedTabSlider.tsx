'use client'
import React from 'react'
import { motion } from 'motion/react'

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

export function AnimatedTabSlider({
  options,
  activeId,
  onChange,
  layoutId,
  className = '',
}: AnimatedTabSliderProps) {
  const generatedId = React.useId()
  const resolvedLayoutId = layoutId || `tab-slider-bg-${generatedId}`
  const hasWidthClass = /\bw-\S+/.test(className)
  const isFullWidth = className.includes('w-full')

  const activeIndex = options.findIndex(opt => opt.id === activeId)
  const safeActiveIndex = activeIndex >= 0 ? activeIndex : 0

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let nextIndex = activeIndex

    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = (safeActiveIndex + 1) % options.length
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = (safeActiveIndex - 1 + options.length) % options.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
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
  }

  return (
    <div
      role='tablist'
      onKeyDown={handleKeyDown}
      className={`relative flex gap-1 rounded-full bg-surface-variant/50 p-1 ${hasWidthClass ? '' : 'w-fit'} max-w-full overflow-x-auto hide-scrollbar ${className}`}
    >
      {options.map(opt => {
        const isActive = opt.id === activeId
        return (
          <button
            key={opt.id}
            id={`tab-${opt.id}`}
            role='tab'
            aria-selected={isActive}
            aria-controls={`panel-${opt.id}`}
            tabIndex={isActive ? 0 : -1}
            type='button'
            onClick={() => {
              onChange(opt.id)
            }}
            className={`relative z-10 ${isFullWidth ? 'flex-1' : 'flex-shrink-0'} rounded-full px-5 py-2 text-sm font-semibold transition-colors duration-200 active:scale-95 ${isActive ? 'text-surface' : 'text-ink-muted hover:text-ink'}`}
          >
            {opt.label}
            {isActive && (
              <motion.div
                layoutId={resolvedLayoutId}
                className='absolute inset-0 -z-10 rounded-full bg-ink shadow-sm'
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
