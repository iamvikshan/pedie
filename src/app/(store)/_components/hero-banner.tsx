"use client"

import { AnimatePresence, motion } from "motion/react"
import Image from "next/image"
import { Button } from "@components/ui/banned-button"
import { useCallback, useEffect, useState } from "react"
import {
  TbArrowRight,
  TbChevronLeft,
  TbChevronRight,
  TbPlayerPauseFilled,
  TbPlayerPlayFilled,
} from "react-icons/tb"
import { heroSlides } from "@/config/hero"
import { GlassDock, DockItem } from "@components/ui/glass-dock"
import {
  useSwipeCycler,
  swipeVariants,
  SWIPE_TRANSITION,
} from "@/hooks/useSwipeCycler"
import { fadeInUp } from "@lib/motion"

const DRAG_CONSTRAINTS = { left: 0, right: 0 } as const

export function HeroBanner() {
  const hasSlides = heroSlides.length > 0
  const {
    index: safeIndex,
    direction,
    next,
    prev,
    goTo,
    handleDragEnd,
  } = useSwipeCycler(heroSlides.length)

  const [isManuallyPaused, setIsManuallyPaused] = useState(false)
  const [isInteractionPaused, setIsInteractionPaused] = useState(false)
  const [imgError, setImgError] = useState<Record<number, boolean>>({})

  const isPaused = isManuallyPaused || isInteractionPaused
  const slide = hasSlides ? heroSlides[safeIndex] : null

  // Auto-advance
  useEffect(() => {
    if (isPaused || !hasSlides) return
    const timer = setInterval(() => {
      next()
    }, 6000)
    return () => {
      clearInterval(timer)
    }
  }, [isPaused, hasSlides, next])

  const handleMouseEnter = useCallback(() => {
    setIsInteractionPaused(true)
  }, [])

  const handleMouseLeave = useCallback(() => {
    setIsInteractionPaused(false)
  }, [])

  const handleTouchStart = useCallback(() => {
    setIsInteractionPaused(true)
  }, [])

  const handleTouchEnd = useCallback(() => {
    setIsInteractionPaused(false)
  }, [])

  const handleImageError = useCallback(() => {
    setImgError(prev => ({ ...prev, [safeIndex]: true }))
  }, [safeIndex])

  const handleTogglePlayPause = useCallback(() => {
    setIsManuallyPaused(p => !p)
  }, [])

  const handleIndicatorClick = useCallback(
    (index: number) => {
      goTo(index)
    },
    [goTo],
  )

  if (!slide) return null

  return (
    <div
      className='relative w-full h-[340px] md:h-[420px] overflow-hidden rounded-3xl bg-surface-variant group'
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      // Pausing interactions when users physically touch the banner
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <AnimatePresence mode='popLayout' custom={direction} initial={false}>
        <motion.div
          key={safeIndex}
          custom={direction}
          variants={swipeVariants}
          initial='enter'
          animate='center'
          exit='exit'
          transition={SWIPE_TRANSITION}
          // Swipe Physics Injections
          drag='x'
          dragConstraints={DRAG_CONSTRAINTS}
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
              onError={handleImageError}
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
                variants={fadeInUp}
                initial='hidden'
                animate='visible'
              >
                <span className='mb-2 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary'>
                  <span className='h-1.5 w-1.5 rounded-full bg-primary animate-pulse' />
                  Featured
                </span>
                <h2 className='mb-3 text-3xl font-extrabold tracking-tight text-ink md:text-5xl lg:text-5xl leading-[1.1]'>
                  {slide.title}
                </h2>
                <p className='mb-6 line-clamp-2 text-sm text-ink-muted md:text-base'>
                  {slide.subtitle}
                </p>
                <Button href={slide.link} className='group font-bold'>
                  {slide.cta}
                  <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
                </Button>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* The "Dynamic Island" Unified Navigation Pill - Mobile Optimized */}
      <GlassDock
        variant='inverse'
        pill={true}
        className='absolute bottom-4 md:bottom-6 left-1/2 -translate-x-1/2 transition-opacity duration-300 md:opacity-0 md:group-hover:opacity-100 rounded-full'
      >
        <DockItem variant='inverse' onClick={prev} aria-label='Previous slide'>
          <TbChevronLeft className='h-5 w-5' />
        </DockItem>

        {/* Slide Indicators */}
        <div className='flex items-center gap-1.5 md:gap-2'>
          {heroSlides.map((_, index) => (
            <SlideIndicator
              key={index}
              index={index}
              safeIndex={safeIndex}
              onClick={handleIndicatorClick}
            />
          ))}
        </div>

        <DockItem
          variant='inverse'
          onClick={handleTogglePlayPause}
          aria-label={isManuallyPaused ? "Resume" : "Pause"}
        >
          {isManuallyPaused ? (
            <TbPlayerPlayFilled className='h-4 w-4' />
          ) : (
            <TbPlayerPauseFilled className='h-4 w-4' />
          )}
        </DockItem>

        <DockItem variant='inverse' onClick={next} aria-label='Next slide'>
          <TbChevronRight className='h-5 w-5' />
        </DockItem>
      </GlassDock>
    </div>
  )
}

type SlideIndicatorProps = {
  index: number
  safeIndex: number
  onClick: (index: number) => void
}

function SlideIndicator({ index, safeIndex, onClick }: SlideIndicatorProps) {
  const handleClick = useCallback(() => {
    onClick(index)
  }, [onClick, index])

  return (
    <button
      onClick={handleClick}
      className={`h-1.5 rounded-full transition-all duration-300 ${
        index === safeIndex
          ? "w-4 md:w-6 bg-white"
          : "w-1.5 md:w-1.5 bg-white/40 hover:bg-white/60"
      }`}
      aria-label={`Go to slide ${index + 1}`}
    />
  )
}
