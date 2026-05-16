'use client'

import { motion } from 'motion/react'
import {
  TbCircleCheck,
  TbRefresh,
  TbShieldCheck,
  TbTruck,
  TbLock,
} from 'react-icons/tb'

// Brand color constants for payment badges
const MPESA_COLOR = '#52B44B'
const PAYPAL_COLOR = '#00457C'
// 10% opaque background equivalents (rgba)
const MPESA_BG = 'rgba(82,180,75,0.1)'
const PAYPAL_BG = 'rgba(0,69,124,0.1)'

// 1. 100% Truthful, highly specific copy.
const BADGES = [
  { title: '3-Month Warranty', icon: TbShieldCheck },
  { title: 'Free Nairobi Delivery', icon: TbTruck },
  { title: '50-Point Inspection', icon: TbCircleCheck },
  { title: '7-Day Returns', icon: TbRefresh },
]

export function TrustBadges() {
  return (
    // By removing borders and standard padding, this strip can sit
    // extremely close to the Hero Carousel above it.
    <section className='w-full'>
      <div className='pedie-container flex flex-col md:flex-row items-start md:items-center justify-between gap-4 py-2'>
        {/* Left: The Core Promises */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className='flex w-full items-center justify-between md:w-auto md:justify-start md:gap-8 overflow-x-auto hide-scrollbar pb-2 md:pb-0'
        >
          {BADGES.map(badge => {
            const Icon = badge.icon
            return (
              <div
                key={badge.title}
                className='flex shrink-0 items-center gap-2 text-ink group'
              >
                <div className='flex h-8 w-8 items-center justify-center rounded-full bg-surface-variant transition-colors group-hover:bg-primary/10'>
                  <Icon
                    className='h-4 w-4 text-ink-muted transition-colors group-hover:text-primary'
                    aria-hidden
                  />
                </div>
                <span className='whitespace-nowrap text-[13px] font-bold text-ink-muted transition-colors group-hover:text-ink'>
                  {badge.title}
                </span>
              </div>
            )
          })}
        </motion.div>

        {/* Right: The Secure Payments Indicator (Replaces Fake Trustpilot) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className='hidden shrink-0 items-center gap-4 md:flex'
        >
          <div className='flex items-center gap-1.5 text-ink-muted'>
            <TbLock className='h-4 w-4' />
            <span className='text-[13px] font-bold uppercase tracking-wider'>
              Secure Checkout
            </span>
          </div>

          {/* Reusing our high-trust payment pills from the Footer */}
          <div className='flex items-center gap-2'>
            <span
              className='flex h-6 items-center justify-center rounded px-2 text-[10px] font-bold tracking-wide'
              style={{ color: MPESA_COLOR, backgroundColor: MPESA_BG }}
            >
              M-PESA
            </span>
            <span
              className='flex h-6 items-center justify-center rounded px-2 text-[10px] font-bold tracking-wide'
              style={{ color: PAYPAL_COLOR, backgroundColor: PAYPAL_BG }}
            >
              PayPal
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
