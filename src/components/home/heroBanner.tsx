'use client'

import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import Image from 'next/image'
import { Button } from '@components/ui/button'
import { useCallback, useEffect, useState } from 'react'
import {
  TbArrowRight,
  TbChevronLeft,
  TbChevronRight,
  TbPlayerPauseFilled,
  TbPlayerPlayFilled,
} from 'react-icons/tb'
import heroSlides from '@/lib/data/hero.json'

// Exported constant so it respects UPPER_SNAKE_CASE if needed elsewhere,
// though typical Framer variants are usually camelCase. We'll leave as is.
export const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? '10%' : '-10%',
    opacity: 0,
    scale: 1.02,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? '-10%' : '10%',
    opacity: 0,
    scale: 0.98,
  }),
}

// How far the user needs to drag (in pixels) to trigger a slide change
const SWIPE_THRESHOLD = 50

export function HeroBanner() {
  const [currentSlide, setCurrentSlide] = useState(0)
  const [direction, setDirection] = useState<number>(1)
  const [isManuallyPaused, setIsManuallyPaused] = useState(false)
  const [isInteractionPaused, setIsInteractionPaused] = useState(false)
  const [imgError, setImgError] = useState<Record<number, boolean>>({})

  const isPaused = isManuallyPaused || isInteractionPaused
  const hasSlides = heroSlides && heroSlides.length > 0
  const safeIndex = hasSlides ? currentSlide % heroSlides.length : 0
  const slide = hasSlides ? heroSlides[safeIndex] : null

  // Auto-advance
  useEffect(() => {
    if (isPaused || !hasSlides) return
    const timer = setInterval(() => {
      setDirection(1)
      setCurrentSlide(prev => (prev + 1) % heroSlides.length)
    }, 6000)
    return () => clearInterval(timer)
  }, [isPaused, hasSlides])

  const handleChevronClick = useCallback((dir: 'prev' | 'next') => {
    setDirection(dir === 'next' ? 1 : -1)
    setCurrentSlide(prev =>
      dir === 'prev'
        ? (prev - 1 + heroSlides.length) % heroSlides.length
        : (prev + 1) % heroSlides.length
    )
  }, [])

  // Framer Motion Drag Handler
  const handleDragEnd = (
    e: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    // Determine intent via offset distance or swipe velocity
    const isSwipeLeft =
      info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -500
    const isSwipeRight =
      info.offset.x > SWIPE_THRESHOLD || info.velocity.x > 500

    if (isSwipeLeft) {
      handleChevronClick('next')
    } else if (isSwipeRight) {
      handleChevronClick('prev')
    }
  }

  if (!slide) return null

  return (
    <div
      className='relative w-full h-[340px] md:h-[420px] overflow-hidden rounded-3xl bg-surface-variant group'
      onMouseEnter={() => setIsInteractionPaused(true)}
      onMouseLeave={() => setIsInteractionPaused(false)}
      // Pausing interactions when users physically touch the banner
      onTouchStart={() => setIsInteractionPaused(true)}
      onTouchEnd={() => setIsInteractionPaused(false)}
    >
      <AnimatePresence mode='popLayout' custom={direction} initial={false}>
        <motion.div
          key={safeIndex}
          custom={direction}
          variants={slideVariants}
          initial='enter'
          animate='center'
          exit='exit'
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          // Swipe Physics Injections
          drag='x'
          dragConstraints={{ left: 0, right: 0 }} // Snaps back if threshold not met
          dragElastic={0.2} // Slight resistance to feel physical
          onDragEnd={handleDragEnd}
          className='absolute inset-0 cursor-grab active:cursor-grabbing'
        >
          {/* Background Image */}
          {!imgError[safeIndex] ? (
            <Image
              src={slide.image}
              alt={slide.title}
              fill
              className='object-cover pointer-events-none' // Disable ghost dragging
              priority={safeIndex === 0}
              onError={() =>
                setImgError(prev => ({ ...prev, [safeIndex]: true }))
              }
            />
          ) : (
            <div className='absolute inset-0 bg-gradient-to-br from-primary/10 to-surface-variant' />
          )}

          {/* Subtle gradient to ensure the right side of the image pops while the left stays readable */}
          <div className='absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-transparent pointer-events-none' />

          {/* The Pedie 2.0 Glass Content Card */}
          <div className='absolute inset-y-0 left-0 flex items-center px-6 md:px-12 pointer-events-none'>
            <div className='w-full max-w-md md:max-w-xl rounded-3xl glass p-6 md:p-8 pointer-events-auto'>
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.4 }}
                className='mb-2 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary'
              >
                <span className='h-1.5 w-1.5 rounded-full bg-primary animate-pulse' />
                Featured
              </motion.div>

              <motion.h2
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.4 }}
                className='mb-3 text-3xl font-extrabold tracking-tight text-ink md:text-5xl lg:text-5xl leading-[1.1]'
              >
                {slide.title}
              </motion.h2>

              <motion.p
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.4 }}
                className='mb-6 text-sm text-ink-muted md:text-base line-clamp-2'
              >
                {slide.subtitle}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.4 }}
              >
                <Button
                  href={slide.link}
                  variant='premium'
                  className='gap-2 group/button'
                >
                  {slide.cta}
                  <TbArrowRight className='h-4 w-4 transition-transform group-hover/button:translate-x-1' />
                </Button>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* The "Dynamic Island" Unified Navigation Pill - Mobile Optimized */}
      <div className='absolute bottom-4 md:bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 md:gap-2 rounded-full glass-inverse px-2 py-1.5 md:px-3 md:py-2 shadow-xl transition-opacity duration-300 md:opacity-0 md:group-hover:opacity-100'>
        <button
          onClick={() => handleChevronClick('prev')}
          className='group relative flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/20 hover:text-white before:absolute before:left-1/2 before:top-1/2 before:h-11 before:w-11 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""]'
          aria-label='Previous slide'
        >
          <TbChevronLeft className='h-5 w-5' />
        </button>

        {/* Slide Indicators */}
        <div className='flex items-center gap-1.5 md:gap-2'>
          {heroSlides.map((_, index) => (
            <button
              key={index}
              onClick={() => {
                setDirection(index > safeIndex ? 1 : -1)
                setCurrentSlide(index)
              }}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === safeIndex
                  ? 'w-4 md:w-6 bg-white'
                  : 'w-1.5 md:w-1.5 bg-white/40 hover:bg-white/60'
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>

        <button
          onClick={() => setIsManuallyPaused(p => !p)}
          className='group relative flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/20 hover:text-white before:absolute before:left-1/2 before:top-1/2 before:h-11 before:w-11 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""]'
          aria-label={isManuallyPaused ? 'Resume' : 'Pause'}
        >
          {isManuallyPaused ? (
            <TbPlayerPlayFilled className='h-4 w-4' />
          ) : (
            <TbPlayerPauseFilled className='h-4 w-4' />
          )}
        </button>

        <button
          onClick={() => handleChevronClick('next')}
          className='group relative flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/20 hover:text-white before:absolute before:left-1/2 before:top-1/2 before:h-11 before:w-11 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""]'
          aria-label='Next slide'
        >
          <TbChevronRight className='h-5 w-5' />
        </button>
      </div>
    </div>
  )
}
