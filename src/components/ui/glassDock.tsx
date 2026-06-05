'use client'

import { motion, type HTMLMotionProps } from 'motion/react'
import type { ElementType, ComponentPropsWithoutRef } from 'react'

export interface GlassDockProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode
  variant?: 'default' | 'inverse'
  /** When true, render the padded/pill presentation (legacy behavior). Default: minimal */
  pill?: boolean
  /** Density preset for pill layout */
  density?: 'compact' | 'normal'
}

export function GlassDock({
  children,
  className,
  variant = 'default',
  pill = false,
  density = 'normal',
  ...props
}: GlassDockProps) {
  const variantClass = variant === 'inverse' ? 'glass-inverse' : 'glass'

  // Minimal default layout (breaking): no padding/gap/shadow unless pill is true.
  const densityGap =
    density === 'compact' ? 'gap-0.5 md:gap-1' : 'gap-1 md:gap-2'
  const pillClasses = pill
    ? `${densityGap} px-2 py-1.5 md:px-3 md:py-2 shadow-xl rounded-full`
    : ''

  return (
    <motion.div
      className={`z-20 flex items-center ${pillClasses} ${variantClass} ${className || ''}`}
      {...props}
    >
      {children}
    </motion.div>
  )
}

type PolymorphicProps<T extends ElementType> = Omit<
  ComponentPropsWithoutRef<T>,
  'as'
> & {
  as?: T
  children?: React.ReactNode
  variant?: 'default' | 'inverse'
}

type DockItemExtra = {
  hitArea?: 'none' | 'default' | 'large'
  fill?: boolean
}

type DockItemProps<T extends ElementType> = PolymorphicProps<T> & DockItemExtra

export function DockItem<T extends ElementType = 'button'>({
  as,
  className,
  children,
  variant = 'default',
  hitArea = 'default',
  fill = false,
  ...props
}: DockItemProps<T>) {
  const Component = (as || 'button') as ElementType
  const variantClass =
    variant === 'inverse'
      ? 'text-white/70 hover:bg-white/20 hover:text-white'
      : 'text-ink-muted hover:bg-surface-variant hover:text-ink'

  const sizeClass = fill ? 'h-full w-full' : 'h-8 w-8'

  let hitAreaClass = ''
  if (hitArea === 'default') {
    hitAreaClass =
      'before:absolute before:left-1/2 before:top-1/2 before:h-11 before:w-11 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""]'
  } else if (hitArea === 'large') {
    hitAreaClass =
      'before:absolute before:left-1/2 before:top-1/2 before:h-14 before:w-14 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""]'
  }

  return (
    <Component
      className={`group relative flex ${sizeClass} items-center justify-center rounded-full transition-colors ${hitAreaClass} ${variantClass} ${className || ''}`}
      {...(props as ComponentPropsWithoutRef<T>)}
    >
      {children}
    </Component>
  )
}
