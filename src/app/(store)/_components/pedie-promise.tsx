"use client"

import { motion } from "motion/react"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { ListTile } from "@components/ui/list-tile"
import {
  IconArrowRight,
  IconPigMoney,
  IconShieldCheck,
  IconTestPipe,
} from "@tabler/icons-react"

const VIEWPORT_ONCE = { once: true }
const TRANSITION_DUR_5 = { duration: 0.5 }
const INITIAL_Y20 = { opacity: 0, y: 20 }
const IN_VIEW_Y0 = { opacity: 1, y: 0 }

const INITIAL_X20 = { opacity: 0, x: 20 }
const IN_VIEW_X0 = { opacity: 1, x: 0 }
const TRANSITION_DUR_5_DELAY_1 = { duration: 0.5, delay: 0.1 }
const TRANSITION_DUR_5_DELAY_2 = { duration: 0.5, delay: 0.2 }
const TRANSITION_DUR_5_DELAY_3 = { duration: 0.5, delay: 0.3 }

export function PediePromise() {
  return (
    <section className='w-full pedie-container py-12 md:py-16'>
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6'>
        {/* LEFT SIDE: The Anchor */}
        <motion.div
          initial={INITIAL_Y20}
          whileInView={IN_VIEW_Y0}
          viewport={VIEWPORT_ONCE}
          transition={TRANSITION_DUR_5}
          // Deliberately dark in BOTH themes: the heading, body and inverted
          // CTA below are all white, so this panel cannot follow `bg-card`
          // (#ffffff in light) without going white-on-white. `neutral-950` is
          // the same value the dark theme gives `card`, and is the established
          // token for a theme-independent dark surface (see _account/hero).
          className='group relative col-span-1 flex flex-col justify-between overflow-hidden rounded-3xl bg-neutral-950 p-8 shadow-2xl md:rounded-[40px] lg:col-span-2 lg:p-12 border border-border'
        >
          <div className='absolute -right-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-[100px] transition-opacity duration-500 group-hover:bg-primary/20' />

          <div className='relative z-10 flex flex-col items-start'>
            <h2 className='mb-4 max-w-xl text-3xl font-extrabold tracking-tight text-white md:text-5xl lg:leading-[1.1]'>
              Premium Tech. <br />
              <span className='text-primary'>Zero Compromise.</span>
            </h2>
            <p className='mb-10 max-w-lg text-lg text-white/70'>
              Save your money and the planet without sacrificing quality. Every
              device on Pedie undergoes rigorous testing to ensure it feels,
              looks, and performs like it just came out of the box.
            </p>
          </div>

          <div className='relative z-10 w-full sm:w-auto'>
            <Link
              href='/quality'
              className={cn(
                buttonVariants({ variant: "secondary" }),
                "w-full sm:w-auto gap-2 bg-white text-black hover:bg-white/90 font-bold",
              )}
            >
              Learn About Our Process
              <IconArrowRight className='size-4 transition-transform group-hover:translate-x-1' />
            </Link>
          </div>
        </motion.div>

        {/* RIGHT SIDE: The Guarantees */}
        <div className='hidden md:grid col-span-1 grid-cols-1 gap-3 sm:grid-cols-1 lg:gap-4'>
          <motion.div
            initial={INITIAL_X20}
            whileInView={IN_VIEW_X0}
            viewport={VIEWPORT_ONCE}
            transition={TRANSITION_DUR_5_DELAY_1}
            className='lg:h-full'
          >
            <ListTile
              leading={
                <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted text-foreground'>
                  <IconPigMoney className='size-6' />
                </div>
              }
              title='Save up to 40%'
              subtitle='Flagship performance at a fraction of the retail price.'
              className='p-4 md:p-6 rounded-3xl bg-card/80 backdrop-blur-sm border border-border/50 transition-all hover:border-border hover:bg-muted/20'
            />
          </motion.div>

          <motion.div
            initial={INITIAL_X20}
            whileInView={IN_VIEW_X0}
            viewport={VIEWPORT_ONCE}
            transition={TRANSITION_DUR_5_DELAY_2}
            className='lg:h-full'
          >
            <ListTile
              leading={
                <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted text-foreground'>
                  <IconShieldCheck className='size-6' />
                </div>
              }
              title='3-Month Warranty'
              subtitle='Comprehensive coverage on all hardware and battery defects.'
              className='p-4 md:p-6 rounded-3xl bg-card/80 backdrop-blur-sm border border-border/50 transition-all hover:border-border hover:bg-muted/20'
            />
          </motion.div>

          <motion.div
            initial={INITIAL_X20}
            whileInView={IN_VIEW_X0}
            viewport={VIEWPORT_ONCE}
            transition={TRANSITION_DUR_5_DELAY_3}
            className='lg:h-full'
          >
            <ListTile
              leading={
                <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted text-foreground'>
                  <IconTestPipe className='size-6' />
                </div>
              }
              title='50-Point Inspection'
              subtitle='Rigorously tested by certified technicians before shipping.'
              className='p-4 md:p-6 rounded-3xl bg-card/80 backdrop-blur-sm border border-border/50 transition-all hover:border-border hover:bg-muted/20'
            />
          </motion.div>
        </div>
      </div>
    </section>
  )
}
