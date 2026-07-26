"use client"

import { useMemo } from "react"
import { motion } from "motion/react"
import {
  TbCrown,
  TbDiamond,
  TbThumbUp,
  TbCheck,
  TbArrowRight,
} from "react-icons/tb"
import { Button } from "@components/ui/banned-button"

const gradingTiers = [
  {
    id: "premium",
    title: "Premium",
    icon: TbCrown,
    color: "text-badge-premium",
    bgColor: "bg-badge-premium",
    barWidth: "w-full",
    description: "Flawless. Looks and feels like it just left the factory.",
    bullets: [
      "Pristine screen & body",
      "≥ 95% Battery health",
      "Original accessories",
    ],
  },
  {
    id: "excellent",
    title: "Excellent",
    icon: TbDiamond,
    color: "text-badge-excellent",
    bgColor: "bg-badge-excellent",
    barWidth: "w-11/12",
    description:
      "Extremely clean. Light micro-scratches invisible from arm's length.",
    bullets: [
      "Very light wear only",
      "≥ 90% Battery health",
      "Perfect functionality",
    ],
  },
  {
    id: "good",
    title: "Good",
    icon: TbThumbUp,
    color: "text-badge-good",
    bgColor: "bg-badge-good",
    barWidth: "w-4/5",
    description:
      "Budget-friendly. Visible signs of wear that disappear under a case.",
    bullets: [
      "Gentle wear, minor marks",
      "≥ 85% Battery health",
      "Maximum budget savings",
    ],
  },
] as const

const CARD_INITIAL = { opacity: 0, y: 20 }
const CARD_WHILE_IN_VIEW = { opacity: 1, y: 0 }
const CARD_VIEWPORT = { once: true }

export function GradingExplainer() {
  return (
    <section className='w-full pedie-container py-12 md:py-20'>
      <div className='relative overflow-hidden rounded-[40px] border border-border/50 bg-surface-variant/20 p-6 shadow-sm md:p-12 lg:p-16'>
        {/* Header section */}
        <div className='mb-10 max-w-xl md:mb-16'>
          <h2 className='mb-4 text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
            Our Condition <span className='text-primary'>Grades</span>
          </h2>
          <p className='text-base font-semibold leading-relaxed text-ink-muted md:text-lg'>
            Every device we sell is 100% functional. We only grade cosmetic
            wear, so you can choose the exact look that fits your budget.
          </p>
        </div>

        {/* the -mx-6 px-6 trick so mobile scrolls to the edge but aligns properly */}
        <div className='-mx-6 flex gap-4 overflow-x-auto px-6 pb-6 pt-2 hide-scrollbar snap-x snap-mandatory md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0'>
          {gradingTiers.map((tier, index) => (
            <GradingCard key={tier.id} tier={tier} index={index} />
          ))}
        </div>

        {/* Footer Link */}
        <div className='mt-8 flex justify-center md:mt-10'>
          <Button
            href='/quality'
            variant='ghost'
            className='group text-ink-muted transition-colors hover:text-ink'
          >
            Read our full Quality Charter
            <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
          </Button>
        </div>
      </div>
    </section>
  )
}

type GradingCardProps = {
  tier: (typeof gradingTiers)[number]
  index: number
}

function GradingCard({ tier, index }: GradingCardProps) {
  const Icon = tier.icon
  const cardTransition = useMemo(
    () => ({
      duration: 0.5,
      delay: index * 0.1,
    }),
    [index],
  )

  return (
    <motion.div
      initial={CARD_INITIAL}
      whileInView={CARD_WHILE_IN_VIEW}
      viewport={CARD_VIEWPORT}
      transition={cardTransition}
      // Mobile: 300px fixed width, snap to start
      // Desktop: Fluid width automatically handled by CSS grid
      className='flex w-[300px] shrink-0 snap-start flex-col rounded-3xl border border-border bg-surface p-6 shadow-sm transition-shadow hover:shadow-md md:w-auto md:p-8'
    >
      {/* Header & Icon */}
      <div className='mb-6 flex items-center gap-3'>
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-variant ${tier.color}`}
        >
          <Icon className='h-6 w-6' />
        </div>
        <h3 className='text-2xl font-bold text-ink'>{tier.title}</h3>
      </div>

      {/* Condition Bar (Visualizer) */}
      <div className='mb-6 flex flex-col gap-2'>
        <div className='flex justify-between text-xs font-bold uppercase tracking-widest text-ink-muted'>
          <span>Cosmetics</span>
          <span>Functionality: 100%</span>
        </div>
        <div className='h-2 w-full overflow-hidden rounded-full bg-surface-variant'>
          <div
            className={`h-full rounded-full ${tier.bgColor} ${tier.barWidth}`}
          />
        </div>
      </div>

      {/* Description */}
      <p className='mb-6 min-h-[48px] text-sm text-ink-muted'>
        {tier.description}
      </p>

      {/* Bullets */}
      <ul className='mb-8 flex flex-col gap-3 border-t border-border/50 pt-6'>
        {tier.bullets.map(bullet => (
          <li
            key={bullet}
            className='flex items-start gap-2 text-sm font-medium text-ink'
          >
            <TbCheck className={`mt-0.5 h-4 w-4 shrink-0 ${tier.color}`} />
            <span>{bullet}</span>
          </li>
        ))}
      </ul>

      {/* Action */}
      <div className='mt-auto pt-4'>
        <Button
          href={`/search?condition=${tier.id}`}
          variant='secondary'
          className='w-full'
        >
          Shop {tier.title}
        </Button>
      </div>
    </motion.div>
  )
}
