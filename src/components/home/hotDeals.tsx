'use client'

import type { ListingWithProduct } from '@app-types/product'
import { ProductCard } from '@/components/catalog/productCard'
import { staggerContainer, staggerItem } from '@lib/motion'
import { motion } from 'motion/react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TbArrowRight, TbFlame } from 'react-icons/tb'

interface HotDealsProps {
  listings: ListingWithProduct[]
}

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
    return () => clearInterval(timer)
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
    return () => clearInterval(interval)
  }, [isHovered])

  const handleMouseEnter = useCallback(() => setIsHovered(true), [])
  const handleMouseLeave = useCallback(() => setIsHovered(false), [])

  if (listings.length === 0) return null

  return (
    <section className='w-full pedie-container py-12 md:py-16'>
      {/* 1. THE HEADER ROW */}
      <div className='mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between'>
        {/* Left Side: Title + Timer Pill */}
        <div className='flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6'>
          <h2 className='flex items-center gap-2 text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
            <TbFlame className='h-8 w-8 text-error' aria-hidden='true' />
            Hot Deals
          </h2>

          {/* Pedie 2.0 Timer Pill */}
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
        </div>

        {/* Right Side: View All Action */}
        <Link
          href='/deals'
          className='group hidden md:inline-flex items-center justify-center gap-2 rounded-full bg-transparent px-5 py-2 text-sm font-bold text-ink transition-all duration-200 hover:bg-surface-variant hover:text-primary active:scale-95'
        >
          View All Deals
          <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
        </Link>
      </div>

      {/* 2. THE GRID (Unified pedie 2.0 dimensions) */}
      <motion.div
        ref={scrollRef}
        className='flex gap-5 overflow-x-auto pb-8 pt-2 hide-scrollbar snap-x'
        initial='hidden'
        animate='visible'
        variants={staggerContainer}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocusCapture={handleMouseEnter}
        onBlurCapture={handleMouseLeave}
      >
        {listings.map(listing => (
          <motion.div
            key={listing.id}
            // Same width constraints and flex wrapper as the other grids
            className='flex w-[220px] shrink-0 snap-start md:w-[260px]'
            variants={staggerItem}
          >
            <ProductCard listing={listing} />
          </motion.div>
        ))}
      </motion.div>

      {/* 3. MOBILE ACTION */}
      <Link
        href='/deals'
        className='group mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-border bg-surface text-sm font-bold text-ink transition-all active:scale-95 md:hidden'
      >
        Explore All Deals
        <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
      </Link>
    </section>
  )
}
