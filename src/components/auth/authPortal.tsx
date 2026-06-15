'use client'

import { SignInForm } from '@components/auth/signinForm'
import { SignUpForm } from '@components/auth/signupForm'
import { Button } from '@components/ui/button'
import { AnimatedTabSlider } from '@components/ui/animatedTabSlider'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useState } from 'react'
import { TbArrowLeft } from 'react-icons/tb'

type AuthPortalProps = {
  initialTab?: 'signin' | 'signup'
  redirectTo?: string
}

export function AuthPortal({
  initialTab = 'signin',
  redirectTo,
}: AuthPortalProps) {
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>(initialTab)

  const isSignIn = activeTab === 'signin'

  const authTabs = [
    { id: 'signin', label: 'Sign In' },
    { id: 'signup', label: 'Sign Up' },
  ]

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
              {isSignIn ? 'Welcome Back' : 'Create Account'}
            </h1>
            <p className='mt-2 text-sm text-ink-muted'>
              {isSignIn
                ? 'Sign in to access your premium refurbished gear'
                : 'Join Pedie Tech for certified quality electronics'}
            </p>
          </div>

          {/* Unified Animated Tab Switcher */}
          <AnimatedTabSlider
            options={authTabs}
            activeId={activeTab}
            onChange={id => {
              setActiveTab(id as 'signin' | 'signup')
            }}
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
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.25, ease: 'easeInOut' }}
                >
                  <SignInForm redirectTo={redirectTo} />
                </motion.div>
              ) : (
                <motion.div
                  key='signup'
                  id='panel-signup'
                  role='tabpanel'
                  aria-labelledby='tab-signup'
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.25, ease: 'easeInOut' }}
                >
                  <SignUpForm redirectTo={redirectTo} />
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
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.4 }}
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
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.4 }}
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
                transition={{ duration: 0.3 }}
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
                transition={{ duration: 0.3 }}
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
