'use client'

import type { HotDealsProps } from '@app-types/ui/components'
import { CatalogCarousel } from '@/components/catalog/catalogCarousel'
import { staggerContainer } from '@lib/motion'
import { motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TbFlame } from 'react-icons/tb'

import { Section } from '@components/ui/section'

export function HotDeals({ listings }: HotDealsProps) {
  const [timeLeft, setTimeLeft] = useState({
    hours: '00',
    minutes: '00',
    seconds: '00',
  })
  const scrollRef = useRef<HTMLDivElement>(null)
  const [isHovered, setIsHovered] = useState(false)

  // Countdown Logic
  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date()
      const midnight = new Date()
      midnight.setHours(24, 0, 0, 0)
      const diff = midnight.getTime() - now.getTime()

      if (diff > 0) {
        setTimeLeft({
          hours: Math.floor((diff / (1000 * 60 * 60)) % 24)
            .toString()
            .padStart(2, '0'),
          minutes: Math.floor((diff / 1000 / 60) % 60)
            .toString()
            .padStart(2, '0'),
          seconds: Math.floor((diff / 1000) % 60)
            .toString()
            .padStart(2, '0'),
        })
      }
    }

    calculateTimeLeft()
    const timer = setInterval(calculateTimeLeft, 1000)
    return () => {
      clearInterval(timer)
    }
  }, [])

  // Auto-scroll logic
  useEffect(() => {
    if (isHovered || !scrollRef.current) return
    const el = scrollRef.current
    const interval = setInterval(() => {
      const maxScroll = el.scrollWidth - el.clientWidth
      if (el.scrollLeft >= maxScroll) {
        el.scrollTo({ left: 0, behavior: 'smooth' })
      } else {
        el.scrollBy({ left: 300, behavior: 'smooth' })
      }
    }, 5000)
    return () => {
      clearInterval(interval)
    }
  }, [isHovered])

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true)
  }, [])
  const handleMouseLeave = useCallback(() => {
    setIsHovered(false)
  }, [])

  if (listings.length === 0) return null

  // 1. Extract the Custom Title UI
  const TitleUI = (
    <span className='flex items-center gap-2'>
      <TbFlame className='h-8 w-8 text-error' aria-hidden='true' />
      Hot Deals
    </span>
  )

  // 2. Extract the Custom Timer UI
  const TimerUI = (
    <div className='flex items-center gap-2 rounded-full border border-error/20 bg-error/5 px-4 py-1.5 shadow-inner'>
      <span className='text-xs font-bold uppercase tracking-widest text-error/80'>
        Ends In
      </span>
      <div className='flex items-center gap-1 font-mono text-base font-bold text-error'>
        <span className='w-6 text-center'>{timeLeft.hours}</span>
        <span className='animate-pulse opacity-50'>:</span>
        <span className='w-6 text-center'>{timeLeft.minutes}</span>
        <span className='animate-pulse opacity-50'>:</span>
        <span className='w-6 text-center'>{timeLeft.seconds}</span>
      </div>
    </div>
  )

  return (
    // framer-motion staggers will pass straight through the LayoutScroller to the children!
    <motion.div initial='hidden' animate='visible' variants={staggerContainer}>
      <Section
        title={TitleUI}
        actionLink='/deals'
        actionLabel='View All Deals'
        headerContent={TimerUI}
      >
        <CatalogCarousel
          ref={scrollRef}
          items={listings}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onFocusCapture={handleMouseEnter}
          onBlurCapture={handleMouseLeave}
        />
      </Section>
    </motion.div>
  )
}
