"use client"

import { motion } from "motion/react"
import Image from "next/image"
import { buttonVariants } from "@components/ui/button-variants"
import { Button } from "@components/ui/button"
import Link from "next/link"
import { cn } from "@utils/cn"
import { useCallback, useState } from "react"
import {
  IconArrowRight,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
} from "@tabler/icons-react"
import { heroSlides } from "@/config/hero"
import {
  Carousel,
  CarouselItem,
  CarouselNext,
  CarouselPrev,
  CarouselStatus,
  CarouselTrack,
  useCarousel,
} from "@components/particles/carousel"
import { CarouselIndicator } from "@components/particles/carousel-indicator"
import { ControlIsland } from "@components/particles/control-island"
import { fadeInUp } from "@lib/motion"

export function HeroBanner() {
  if (heroSlides.length === 0) return null

  return (
    <Carousel
      count={heroSlides.length}
      autoplay
      intervalMs={6000}
      label='Featured'
      className='relative w-full h-[340px] md:h-[420px] overflow-hidden rounded-3xl bg-muted'
    >
      <CarouselTrack className='h-full'>
        {heroSlides.map((slide, index) => (
          <CarouselItem key={slide.title} className='relative w-full h-full'>
            <HeroSlide slide={slide} priority={index === 0} />
          </CarouselItem>
        ))}
      </CarouselTrack>

      <HeroControls />
    </Carousel>
  )
}

/**
 * The island and everything in it.
 *
 * Split out because the controls need `useCarousel`, which only resolves
 * inside the provider. Buttons B are deliberately absent: they existed to give
 * the hero a visible affordance while the island was hidden on desktop, and
 * the island is no longer hidden. Two prev/next pairs would be duplicate
 * chrome and twice the tab stops for one action.
 */
function HeroControls() {
  const { index, count, goTo, isPlaying, togglePlaying, canAutoplay } =
    useCarousel()

  return (
    <div className='absolute bottom-4 md:bottom-6 left-1/2 -translate-x-1/2 z-10'>
      {/* Step controls at the CAPSULE'S EDGES, indicator and pause between.

          Every control carries `text-glass-inverse-foreground` explicitly.
          `glass-inverse` sets `color` on the island, but a ghost Button's
          `text-foreground` is a separate utility with the same specificity, and
          Tailwind v4 emits it later in the cascade, so inheritance loses.
          A `& *` descendant selector also ties (same single-class specificity)
          and loses the same way. Explicit class on each control is the only
          answer that survives the cascade. */}
      <ControlIsland>
        <CarouselPrev
          variant='ghost'
          size='icon-sm'
          className='text-glass-inverse-foreground hover:bg-white/15 hover:text-glass-inverse-foreground'
        />

        <CarouselIndicator
          count={count}
          activeIndex={index}
          onSelect={goTo}
          label='Featured slides'
          tone='contrast'
          className='mx-1'
        />

        {/* Only offered when autoplay is actually running. Under
            prefers-reduced-motion `canAutoplay` is false and the hero is
            static, so a pause control would toggle nothing. */}
        {canAutoplay && (
          <Button
            variant='ghost'
            size='icon-sm'
            onClick={togglePlaying}
            aria-label={isPlaying ? "Pause slideshow" : "Resume slideshow"}
            className='text-glass-inverse-foreground hover:bg-white/15 hover:text-glass-inverse-foreground'
          >
            {isPlaying ? (
              <IconPlayerPauseFilled className='size-4' />
            ) : (
              <IconPlayerPlayFilled className='size-4' />
            )}
          </Button>
        )}

        <CarouselNext
          variant='ghost'
          size='icon-sm'
          className='text-glass-inverse-foreground hover:bg-white/15 hover:text-glass-inverse-foreground'
        />
        <CarouselStatus />
      </ControlIsland>
    </div>
  )
}

type HeroSlideProps = {
  slide: (typeof heroSlides)[number]
  priority: boolean
}

function HeroSlide({ slide, priority }: HeroSlideProps) {
  const [imgError, setImgError] = useState(false)

  const handleImageError = useCallback(() => {
    setImgError(true)
  }, [])

  return (
    <>
      {imgError ? (
        <div className='absolute inset-0 bg-gradient-to-br from-primary/10 to-muted' />
      ) : (
        <Image
          src={slide.image}
          alt={slide.title}
          fill
          className='object-cover pointer-events-none'
          priority={priority}
          onError={handleImageError}
        />
      )}

      <div className='absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-transparent pointer-events-none' />

      <div className='absolute inset-y-0 left-0 flex items-center px-6 md:px-12 pointer-events-none'>
        <div className='w-full max-w-md md:max-w-xl rounded-3xl bg-card/80 backdrop-blur-sm border border-border p-6 md:p-8 pointer-events-auto shadow-sm'>
          <motion.div variants={fadeInUp} initial='hidden' animate='visible'>
            <h2 className='mb-3 text-3xl font-extrabold tracking-tight text-foreground md:text-5xl lg:text-5xl leading-[1.1]'>
              {slide.title}
            </h2>
            <p className='mb-6 line-clamp-2 text-sm text-muted-foreground md:text-base'>
              {slide.subtitle}
            </p>
            <div className='w-fit'>
              <Link
                href={slide.link}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "group font-bold gap-2",
                )}
              >
                {slide.cta}
                <IconArrowRight className='size-4 transition-transform group-hover:translate-x-1' />
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </>
  )
}
