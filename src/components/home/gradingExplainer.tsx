'use client'

import { motion } from 'motion/react'
import {
  TbCrown,
  TbDiamond,
  TbThumbUp,
  TbCheck,
  TbArrowRight,
} from 'react-icons/tb'
import { Button } from '@components/ui/button'

const gradingTiers = [
  {
    id: 'premium',
    title: 'Premium',
    icon: TbCrown,
    color: 'text-badge-premium',
    bgColor: 'bg-badge-premium',
    barWidth: 'w-full',
    description: 'Flawless. Looks and feels like it just left the factory.',
    bullets: [
      'Pristine screen & body',
      '≥ 95% Battery health',
      'Original accessories',
    ],
  },
  {
    id: 'excellent',
    title: 'Excellent',
    icon: TbDiamond,
    color: 'text-badge-excellent',
    bgColor: 'bg-badge-excellent',
    barWidth: 'w-[90%]',
    description: 'Fantastic condition. Minimal signs of previous love.',
    bullets: [
      'Screen is practically flawless',
      'Micro-scratches visible from 8 inches',
      '≥ 85% Battery health',
    ],
  },
  {
    id: 'good',
    title: 'Good',
    icon: TbThumbUp,
    color: 'text-badge-good',
    bgColor: 'bg-badge-good',
    barWidth: 'w-[75%]',
    description: 'The best value. Perfectly functional with visible character.',
    bullets: [
      'Visible scratches on body',
      'Screen free of deep grooves',
      '≥ 80% Battery health',
    ],
  },
]

export function GradingExplainer() {
  return (
    <section className='w-full pedie-container py-12 md:py-16'>
      <div className='flex flex-col rounded-[2.5rem] border border-border/50 bg-surface-variant/30 p-6 shadow-sm md:p-12 overflow-hidden'>
        {/* Header */}
        <div className='mb-8 md:mb-12 flex flex-col items-center text-center'>
          <h2 className='mb-4 text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
            No surprises. <span className='text-primary'>Just great tech.</span>
          </h2>
          <p className='max-w-2xl text-lg text-ink-muted'>
            Every device on Pedie is fully functional, sanitized, and
            data-wiped. The only difference is cosmetic. Choose the grade that
            fits your budget.
          </p>
        </div>

        {/* the -mx-6 px-6 trick so mobile scrolls to the edge but aligns properly */}
        <div className='-mx-6 flex gap-4 overflow-x-auto px-6 pb-6 pt-2 hide-scrollbar snap-x snap-mandatory md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0'>
          {gradingTiers.map((tier, index) => {
            const Icon = tier.icon
            return (
              <motion.div
                key={tier.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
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
                      <TbCheck
                        className={`mt-0.5 h-4 w-4 shrink-0 ${tier.color}`}
                      />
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
          })}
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
