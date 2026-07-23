"use client"

import { SignInForm } from "@/app/(auth)/auth/_components/signin-form"
import { SignUpForm } from "@/app/(auth)/auth/_components/signup-form"
import { AnimatedTabSlider } from "@/components/ui/slider"
import { Button } from "@components/ui/button"
import { AnimatePresence, motion } from "motion/react"
import Image from "next/image"
import { useCallback, useState } from "react"
import { TbArrowLeft } from "react-icons/tb"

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

const FORM_TRANSITION = { duration: 0.25 }
const IMAGE_TRANSITION = { duration: 0.4 }
const TAG_TRANSITION = { duration: 0.3 }

const FORM_SIGNIN_INITIAL = { opacity: 0, x: -20 }
const FORM_SIGNIN_ANIMATE = { opacity: 1, x: 0 }
const FORM_SIGNIN_EXIT = { opacity: 0, x: 20 }

const FORM_SIGNUP_INITIAL = { opacity: 0, x: 20 }
const FORM_SIGNUP_ANIMATE = { opacity: 1, x: 0 }
const FORM_SIGNUP_EXIT = { opacity: 0, x: -20 }

const IMAGE_INITIAL = { opacity: 0, scale: 1.05 }
const IMAGE_ANIMATE = { opacity: 1, scale: 1 }
const IMAGE_EXIT = { opacity: 0, scale: 1.05 }

const TAG_INITIAL = { opacity: 0, y: 15 }
const TAG_ANIMATE = { opacity: 1, y: 0 }
const TAG_EXIT = { opacity: 0, y: -15 }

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
      <div className='flex flex-col justify-center bg-surface px-6 py-12 transition-colors duration-200 sm:px-12 lg:px-20 xl:px-24'>
        <div className='mx-auto flex w-full max-w-sm flex-col'>
          {/* Back to Home Link */}
          <Button
            href='/'
            variant='ghost'
            size='sm'
            className='-ml-4 mb-8 self-start gap-2 text-ink-muted'
          >
            <TbArrowLeft className='h-4 w-4' />
            Back to Home
          </Button>

          {/* Heading */}
          <div className='mb-8'>
            <h1 className='font-heading text-3xl font-extrabold tracking-tight text-ink'>
              {isSignIn ? "Welcome Back" : "Create Account"}
            </h1>
            <p className='mt-2 text-sm text-ink-muted'>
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
                  initial={FORM_SIGNIN_INITIAL}
                  animate={FORM_SIGNIN_ANIMATE}
                  exit={FORM_SIGNIN_EXIT}
                  transition={FORM_TRANSITION}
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
                  initial={FORM_SIGNUP_INITIAL}
                  animate={FORM_SIGNUP_ANIMATE}
                  exit={FORM_SIGNUP_EXIT}
                  transition={FORM_TRANSITION}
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
      <div className='relative hidden select-none items-center justify-center overflow-hidden bg-surface-variant lg:flex'>
        {/* Animated Image Transition */}
        <AnimatePresence mode='wait'>
          {isSignIn ? (
            <motion.div
              key='signin-img'
              initial={IMAGE_INITIAL}
              animate={IMAGE_ANIMATE}
              exit={IMAGE_EXIT}
              transition={IMAGE_TRANSITION}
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
              initial={IMAGE_INITIAL}
              animate={IMAGE_ANIMATE}
              exit={IMAGE_EXIT}
              transition={IMAGE_TRANSITION}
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
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={TAG_TRANSITION}
                className='glass max-w-md rounded-3xl p-8'
              >
                <span className='mb-3 inline-block rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wider text-on-primary'>
                  The Pedie Promise
                </span>
                <h2 className='font-heading text-2xl font-bold tracking-tight text-ink'>
                  premium tech. zero compromise.
                </h2>
                <p className='mt-2 text-sm leading-relaxed text-ink-muted'>
                  All our flagship devices undergo an exhaustive 50-point
                  hardware inspection. Certified functionality, backed by
                  standard warranty.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key='signup-tag'
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={TAG_TRANSITION}
                className='glass max-w-md rounded-3xl p-8'
              >
                <span className='mb-3 inline-block rounded-full bg-badge-premium px-3 py-1 text-xs font-bold uppercase tracking-wider text-on-primary'>
                  Certified Quality
                </span>
                <h2 className='font-heading text-2xl font-bold tracking-tight text-ink'>
                  expertly restored. certified quality.
                </h2>
                <p className='mt-2 text-sm leading-relaxed text-ink-muted'>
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
