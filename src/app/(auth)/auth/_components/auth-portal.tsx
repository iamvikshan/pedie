"use client"

import { SignInForm } from "@/app/(auth)/auth/_components/signin-form"
import { SignUpForm } from "@/app/(auth)/auth/_components/signup-form"
import { AnimatedTabSlider } from "@components/particles/animated-tab-slider"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { AnimatePresence, motion } from "motion/react"
import Image from "next/image"
import { useCallback, useState } from "react"
import { IconArrowLeft } from "@tabler/icons-react"

type AuthPortalProps = {
  initialTab?: "signin" | "signup"
  redirectTo?: string | undefined
  defaultEmail?: string | undefined
  nonce?: string | undefined
}

const AUTH_TABS = [
  { id: "signin", label: "Sign In" },
  { id: "signup", label: "Sign Up" },
]

import {
  easeTransition,
  fadeInUp,
  scaleFadeVariants,
  tabSlideLeftVariants,
  tabSlideRightVariants,
} from "@lib/motion"

export function AuthPortal({
  initialTab = "signin",
  redirectTo,
  defaultEmail,
  nonce,
}: AuthPortalProps) {
  const [activeTab, setActiveTab] = useState<"signin" | "signup">(initialTab)

  const isSignIn = activeTab === "signin"

  const handleTabChange = useCallback((id: string) => {
    setActiveTab(id as "signin" | "signup")
  }, [])

  return (
    <div className='grid min-h-screen w-full grid-cols-1 bg-background lg:grid-cols-2'>
      {/* Left: Form Column */}
      <div className='flex flex-col justify-center bg-card px-6 py-12 transition-colors duration-200 sm:px-12 lg:px-20 xl:px-24'>
        <div className='mx-auto flex w-full max-w-sm flex-col'>
          {/* Back to Home Link */}
          <Link
            href='/'
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "-ml-4 mb-8 self-start gap-2 text-muted-foreground hover:text-foreground",
            )}
          >
            <IconArrowLeft className='size-4' />
            Back to Home
          </Link>

          {/* Heading */}
          <div className='mb-8'>
            <h1 className='font-heading text-3xl font-extrabold tracking-tight text-foreground'>
              {isSignIn ? "Welcome Back" : "Create Account"}
            </h1>
            <p className='mt-2 text-sm text-muted-foreground'>
              {isSignIn
                ? "Sign in to access your premium refurbished gear"
                : "Join Pedie Tech for certified quality electronics"}
            </p>
          </div>

          {/* Unified Animated Tab Switcher */}
          <AnimatedTabSlider
            options={AUTH_TABS}
            activeId={activeTab}
            onChange={handleTabChange}
            className='w-full mb-8'
          />

          {/* Interactive Form Switcher (Framer Motion) */}
          <div className='relative min-h-[360px] overflow-hidden'>
            <AnimatePresence mode='wait'>
              {isSignIn ? (
                <motion.div
                  key='signin'
                  id='panel-signin'
                  role='tabpanel'
                  aria-labelledby='tab-signin'
                  variants={tabSlideLeftVariants}
                  initial='hidden'
                  animate='visible'
                  exit='exit'
                  transition={easeTransition}
                >
                  <SignInForm
                    redirectTo={redirectTo}
                    defaultEmail={defaultEmail}
                    nonce={nonce}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key='signup'
                  id='panel-signup'
                  role='tabpanel'
                  aria-labelledby='tab-signup'
                  variants={tabSlideRightVariants}
                  initial='hidden'
                  animate='visible'
                  exit='exit'
                  transition={easeTransition}
                >
                  <SignUpForm
                    redirectTo={redirectTo}
                    defaultEmail={defaultEmail}
                    nonce={nonce}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Right: Cinematic Column */}
      <div className='relative hidden select-none items-center justify-center overflow-hidden bg-muted lg:flex'>
        {/* Animated Image Transition */}
        <AnimatePresence mode='wait'>
          {isSignIn ? (
            <motion.div
              key='signin-img'
              variants={scaleFadeVariants}
              initial='hidden'
              animate='visible'
              exit='exit'
              transition={easeTransition}
              className='absolute inset-0 h-full w-full'
            >
              <Image
                src='/images/hero/smartphones.jpg'
                alt='Premium phone curves'
                fill
                priority
                sizes='50vw'
                className='object-cover object-center'
              />
            </motion.div>
          ) : (
            <motion.div
              key='signup-img'
              variants={scaleFadeVariants}
              initial='hidden'
              animate='visible'
              exit='exit'
              transition={easeTransition}
              className='absolute inset-0 h-full w-full'
            >
              <Image
                src='/images/hero/laptops.jpg'
                alt='Premium flagship tech'
                fill
                priority
                sizes='50vw'
                className='object-cover object-center'
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Ambient Dark Gradient Mask */}
        <div className='pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent' />

        {/* Branding Overlay Card */}
        <div className='absolute bottom-12 left-12 right-12 z-20'>
          <AnimatePresence mode='wait'>
            {isSignIn ? (
              <motion.div
                key='signin-tag'
                variants={fadeInUp}
                initial='hidden'
                animate='visible'
                exit='hidden'
                transition={easeTransition}
                className='bg-card/80 backdrop-blur-sm border border-border max-w-md rounded-3xl p-8 shadow-lg'
              >
                <span className='mb-3 inline-block rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground'>
                  The Pedie Promise
                </span>
                <h2 className='font-heading text-2xl font-bold tracking-tight text-foreground'>
                  premium tech. zero compromise.
                </h2>
                <p className='mt-2 text-sm leading-relaxed text-muted-foreground'>
                  All our flagship devices undergo an exhaustive 50-point
                  hardware inspection. Certified functionality, backed by
                  standard warranty.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key='signup-tag'
                variants={fadeInUp}
                initial='hidden'
                animate='visible'
                exit='hidden'
                transition={easeTransition}
                className='bg-card/80 backdrop-blur-sm border border-border max-w-md rounded-3xl p-8 shadow-lg'
              >
                <span className='mb-3 inline-block rounded-full bg-badge-premium px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground'>
                  Certified Quality
                </span>
                <h2 className='font-heading text-2xl font-bold tracking-tight text-foreground'>
                  expertly restored. certified quality.
                </h2>
                <p className='mt-2 text-sm leading-relaxed text-muted-foreground'>
                  Sustainable premium retail. Save carbon footprint and budget
                  without compromising on pristine, factory-inspected
                  performance.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
