'use client'

import { motion } from 'motion/react'
import { Button } from '@components/ui/button'
import {
  TbArrowRight,
  TbPigMoney,
  TbShieldCheck,
  TbTestPipe,
} from 'react-icons/tb'

export function PediePromise() {
  return (
    <section className='w-full pedie-container py-12 md:py-16'>
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6'>
        {/* LEFT SIDE: The Anchor (Spans 2 columns on Desktop) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className='group relative col-span-1 flex flex-col justify-between overflow-hidden rounded-3xl bg-ink p-8 shadow-2xl md:rounded-[40px] lg:col-span-2 lg:p-12'
        >
          {/* Subtle Background Glow */}
          <div className='absolute -right-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-[100px] transition-opacity duration-500 group-hover:bg-primary/20' />

          <div className='relative z-10 flex flex-col items-start'>
            <h2 className='mb-4 max-w-xl text-3xl font-extrabold tracking-tight text-surface md:text-5xl lg:leading-[1.1]'>
              Premium Tech. <br />
              <span className='text-primary'>Zero Compromise.</span>
            </h2>
            <p className='mb-10 max-w-lg text-lg text-surface/70'>
              Save your money and the planet without sacrificing quality. Every
              device on Pedie undergoes rigorous testing to ensure it feels,
              looks, and performs like it just came out of the box.
            </p>
          </div>

          <div className='relative z-10'>
            <Button
              href='/quality'
              variant='inverse'
              className='w-full sm:w-auto gap-2'
            >
              Learn About Our Process
              <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
            </Button>
          </div>
        </motion.div>

        {/* RIGHT SIDE: The Guarantees */}
        {/* 'hidden md:grid' to remove list fatigue on mobile phones */}
        <div className='hidden md:grid col-span-1 grid-cols-1 gap-3 sm:grid-cols-1 lg:gap-4'>
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className='flex flex-row items-center gap-4 rounded-3xl border border-border/50 bg-surface-variant/30 p-4 backdrop-blur-sm transition-colors hover:border-primary/30 hover:bg-surface-variant/80 md:p-6 lg:h-full'
          >
            <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary'>
              <TbPigMoney className='h-6 w-6' />
            </div>
            <div className='flex flex-col'>
              <h3 className='text-base font-bold text-ink'>Save up to 40%</h3>
              <p className='text-sm text-ink-muted line-clamp-2'>
                Flagship performance at a fraction of the retail price.
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className='flex flex-row items-center gap-4 rounded-3xl border border-border/50 bg-surface-variant/30 p-4 backdrop-blur-sm transition-colors hover:border-primary/30 hover:bg-surface-variant/80 md:p-6 lg:h-full'
          >
            <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary'>
              <TbShieldCheck className='h-6 w-6' />
            </div>
            <div className='flex flex-col'>
              <h3 className='text-base font-bold text-ink'>3-Month Warranty</h3>
              <p className='text-sm text-ink-muted line-clamp-2'>
                Comprehensive coverage on all hardware and battery defects.
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className='flex flex-row items-center gap-4 rounded-3xl border border-border/50 bg-surface-variant/30 p-4 backdrop-blur-sm transition-colors hover:border-primary/30 hover:bg-surface-variant/80 md:p-6 lg:h-full'
          >
            <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary'>
              <TbTestPipe className='h-6 w-6' />
            </div>
            <div className='flex flex-col'>
              <h3 className='text-base font-bold text-ink'>
                50-Point Inspection
              </h3>
              <p className='text-sm text-ink-muted line-clamp-2'>
                Rigorously tested by certified technicians before shipping.
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
