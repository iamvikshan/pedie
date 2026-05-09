'use client'

import { motion, type Variants } from 'framer-motion'
import type { ElementType, ReactNode } from 'react'
import { fadeInUp } from '@lib/motion'

interface MotionFadeInProps {
  children: ReactNode
  /** HTML element to render. Defaults to 'div'. */
  as?: 'div' | 'section' | 'article' | 'header' | 'footer'
  /** Stagger delay before the fade begins, in seconds */
  delay?: number
  /** Duration of the fade, in seconds */
  duration?: number
  /** When true, replays every time the element re-enters the viewport */
  replayOnView?: boolean
  className?: string
}

/**
 * Tiny client wrapper that fades children in once they scroll into view.
 *
 * Use this so a section can stay a server component while only the
 * animation child is client-rendered.
 */
export function MotionFadeIn({
  children,
  as = 'div',
  delay = 0,
  duration = 0.5,
  replayOnView = false,
  className,
}: MotionFadeInProps) {
  const Component = motion[as] as ElementType
  const variants: Variants = fadeInUp
  return (
    <Component
      className={className}
      initial='hidden'
      whileInView='visible'
      viewport={{ once: !replayOnView, amount: 0.2 }}
      transition={{ duration, delay, ease: 'easeOut' }}
      variants={variants}
    >
      {children}
    </Component>
  )
}
