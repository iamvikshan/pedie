"use client"

import { motion } from "motion/react"
import {
  IconCircleCheck,
  IconRefresh,
  IconShieldCheck,
  IconTruck,
  IconLock,
} from "@tabler/icons-react"
import { BrandPlate, MpesaMark, PaypalMark } from "@components/ui/brand-logos"

// 1. 100% Truthful, highly specific copy.
const BADGES = [
  { title: "3-Month Warranty", icon: IconShieldCheck },
  { title: "Free Nairobi Delivery", icon: IconTruck },
  { title: "50-Point Inspection", icon: IconCircleCheck },
  { title: "7-Day Returns", icon: IconRefresh },
]

const ANIM_INITIAL = { opacity: 0, y: 10 }
const ANIM_ANIMATE = { opacity: 1, y: 0 }
const TRANSITION_BADGES = { duration: 0.5, delay: 0.3 }
const TRANSITION_PAYMENT = { duration: 0.5, delay: 0.4 }

export function TrustBadges() {
  return (
    // By removing borders and standard padding, this strip can sit
    // extremely close to the Hero Carousel above it.
    <section className='w-full'>
      <div className='pedie-container flex flex-col md:flex-row items-start md:items-center justify-between gap-4 py-2'>
        {/* Left: The Core Promises */}
        <motion.div
          initial={ANIM_INITIAL}
          animate={ANIM_ANIMATE}
          transition={TRANSITION_BADGES}
          className='flex w-full items-center justify-between md:w-auto md:justify-start md:gap-8 overflow-x-auto hide-scrollbar pb-2 md:pb-0'
        >
          {BADGES.map(badge => {
            const Icon = badge.icon
            return (
              <div
                key={badge.title}
                className='flex shrink-0 items-center gap-2 text-foreground group'
              >
                <div className='flex h-8 w-8 items-center justify-center rounded-full bg-muted transition-colors group-hover:bg-primary/10'>
                  <Icon
                    className='h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary'
                    aria-hidden
                  />
                </div>
                <span className='whitespace-nowrap text-[13px] font-bold text-muted-foreground transition-colors group-hover:text-foreground'>
                  {badge.title}
                </span>
              </div>
            )
          })}
        </motion.div>

        {/* Right: The Secure Payments Indicator (Replaces Fake Trustpilot) */}
        <motion.div
          initial={ANIM_INITIAL}
          animate={ANIM_ANIMATE}
          transition={TRANSITION_PAYMENT}
          className='hidden shrink-0 items-center gap-4 md:flex'
        >
          <div className='flex items-center gap-1.5 text-muted-foreground'>
            <IconLock className='h-4 w-4' />
            <span className='text-[13px] font-bold uppercase tracking-wider'>
              Secure Checkout
            </span>
          </div>

          {/* The real accepted-payment marks — shared with the footer and the
              checkout trust strip (never the custom text pills). */}
          <div className='flex items-center gap-2'>
            <BrandPlate label='M-Pesa'>
              <MpesaMark height={16} />
            </BrandPlate>
            <BrandPlate label='PayPal'>
              <PaypalMark height={14} />
            </BrandPlate>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
