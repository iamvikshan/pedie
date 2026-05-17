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

interface AnimatedCounterProps {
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

    return () => clearInterval(timer)
  }, [isInView, target])

  return (
    <motion.span
      ref={ref}
      className='text-3xl md:text-4xl font-extrabold tracking-tight text-primary'
    >
      {count}
      {suffix}
    </motion.span>
  )
}

export function SustainabilitySection() {
  return (
    <motion.section
      className='relative overflow-hidden bg-surface-variant/30 border-y border-border/50 py-16 md:py-24'
      variants={fadeInUp}
      initial='hidden'
      whileInView='visible'
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
    >
      {/* Premium Gradient Orbs */}
      <div
        className='absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-[100px]'
        aria-hidden='true'
      />
      <div
        className='absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-primary/10 blur-[100px]'
        aria-hidden='true'
      />

      <div className='w-full pedie-container relative z-10'>
        <div className='max-w-3xl mx-auto text-center flex flex-col items-center'>
          <div className='mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary'>
            <TbLeaf className='h-8 w-8' />
          </div>

          <h2 className='text-3xl md:text-5xl font-extrabold tracking-tight text-ink mb-6'>
            Join the <span className='text-primary'>Circular Economy.</span>
          </h2>

          <p className='text-lg md:text-xl text-ink-muted mb-12 leading-relaxed'>
            By choosing refurbished electronics, you&apos;re not just saving
            money—you&apos;re actively reducing e-waste in Kenya and extending
            the lifecycle of perfectly good devices.
          </p>

          <div className='grid w-full grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 mb-12'>
            {SUSTAINABILITY_STATS.map(stat => {
              const Icon = ICON_MAP[stat.icon]
              return (
                <div
                  key={stat.label}
                  className='p-6 md:p-8 rounded-3xl border border-border/50 bg-surface/50 backdrop-blur-md shadow-sm flex flex-col items-center gap-3 transition-transform hover:-translate-y-1'
                >
                  {Icon && (
                    <div className='flex h-12 w-12 items-center justify-center rounded-full bg-surface-variant text-ink'>
                      <Icon className='w-6 h-6' />
                    </div>
                  )}
                  <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                  <div className='text-sm font-bold text-ink-muted uppercase tracking-wider'>
                    {stat.label}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Upgraded to our new Polymorphic Button */}
          <Button href='/collections/smartphones' variant='primary' size='lg'>
            Start Shopping Responsibly
          </Button>
        </div>
      </div>
    </motion.section>
  )
}
