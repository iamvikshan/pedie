'use client'

import { fadeInUp } from '@lib/motion'
import { motion, useInView } from 'motion/react'
import type { ComponentType } from 'react'
import { useEffect, useRef, useState } from 'react'
import { TbLeaf, TbRecycle, TbShieldCheck } from 'react-icons/tb'
import { Button } from '@components/ui/button'

export const SUSTAINABILITY_STATS = [
  { label: 'Devices Saved', value: 1000, suffix: '+', icon: 'TbRecycle' },
  { label: 'Average Savings', value: 40, suffix: '%', icon: 'TbLeaf' },
  { label: 'Warranty', value: 3, suffix: '-Month', icon: 'TbShieldCheck' },
] as const

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  TbRecycle,
  TbLeaf,
  TbShieldCheck,
}

type AnimatedCounterProps = {
  target: number
  suffix: string
}

function AnimatedCounter({ target, suffix }: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const isInView = useInView(ref, { once: true })
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!isInView) return

    const duration = 2000
    const steps = 60
    const increment = target / steps
    const stepDuration = duration / steps
    let current = 0

    const timer = setInterval(() => {
      current += increment
      if (current >= target) {
        setCount(target)
        clearInterval(timer)
      } else {
        setCount(Math.floor(current))
      }
    }, stepDuration)

    return () => {
      clearInterval(timer)
    }
  }, [isInView, target])

  return (
    <motion.span
      ref={ref}
      className='text-2xl md:text-4xl font-extrabold tracking-tight text-primary'
    >
      {/* 1. The visually animating counter (Hidden from bots & screen readers) */}
      <span aria-hidden='true'>
        {count}
        {suffix}
      </span>

      {/* 2. The factual value (Hidden from eyes, visible to Google & screen readers) */}
      <span className='sr-only'>
        {target}
        {suffix}
      </span>
    </motion.span>
  )
}

export function SustainabilitySection() {
  return (
    <motion.section
      layout
      className='w-full pedie-container'
      variants={fadeInUp}
      initial='hidden'
      whileInView='visible'
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
    >
      {/* The Floating Island Wrapper (40px border radius!) */}
      <div className='relative overflow-hidden rounded-[40px] border border-border/50 bg-surface-variant/50 p-8 md:p-16 lg:p-24 shadow-sm'>
        {/* Premium Gradient Orbs */}
        <div
          className='absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-[100px]'
          aria-hidden='true'
        />
        <div
          className='absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-primary/10 blur-[100px]'
          aria-hidden='true'
        />

        <div className='relative z-10 mx-auto flex max-w-3xl flex-col items-center text-center'>
          <div className='mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary shadow-inner'>
            <TbLeaf className='h-8 w-8' />
          </div>

          <h2 className='mb-4 text-3xl font-extrabold tracking-tight text-ink md:text-5xl'>
            Join the <span className='text-primary'>Circular Economy.</span>
          </h2>

          <p className='mb-10 text-base leading-relaxed text-ink-muted md:mb-12 md:text-xl'>
            By choosing refurbished electronics, you&apos;re not just saving
            money—you&apos;re actively reducing e-waste in Kenya and extending
            the lifecycle of perfectly good devices.
          </p>

          {/* Mobile Diet: flex-col with horizontal cards on mobile, grid on desktop */}
          <div className='mb-10 flex w-full flex-col gap-3 md:mb-12 md:grid md:grid-cols-3 md:gap-6'>
            {SUSTAINABILITY_STATS.map(stat => {
              const Icon = ICON_MAP[stat.icon]
              return (
                <div
                  key={stat.label}
                  className='group flex flex-row items-center gap-4 rounded-3xl border border-border/50 bg-surface/80 p-4 shadow-sm backdrop-blur-md transition-all hover:-translate-y-1 hover:border-primary/30 hover:shadow-md md:flex-col md:justify-center md:p-8'
                >
                  {Icon && (
                    <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-variant text-ink transition-colors group-hover:bg-primary/10 group-hover:text-primary'>
                      <Icon className='h-6 w-6' />
                    </div>
                  )}
                  {/* Text Container aligned left on mobile, center on desktop */}
                  <div className='flex flex-col items-start md:items-center'>
                    <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                    <div className='text-xs font-bold uppercase tracking-wider text-ink-muted mt-0.5 md:mt-2'>
                      {stat.label}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Call to Action */}
          <Button
            href='/shop/smartphones'
            variant='premium'
            size='lg'
            className='w-full sm:w-auto'
          >
            Start Shopping Responsibly
          </Button>
        </div>
      </div>
    </motion.section>
  )
}
