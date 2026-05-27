'use client'

import { SignInForm } from '@components/auth/signinForm'
import { SignUpForm } from '@components/auth/signupForm'
import { Button } from '@components/ui/button'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useState } from 'react'
import { TbArrowLeft } from 'react-icons/tb'

interface AuthPortalProps {
  initialTab?: 'signin' | 'signup'
  redirectTo?: string
}

export function AuthPortal({
  initialTab = 'signin',
  redirectTo,
}: AuthPortalProps) {
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>(initialTab)

  const isSignIn = activeTab === 'signin'

  return (
    <div className='min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-background'>
      {/* Left: Form Column */}
      <div className='flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20 xl:px-24 bg-surface transition-colors duration-200'>
        <div className='mx-auto w-full max-w-sm flex flex-col'>
          {/* Back to Home Link */}
          <Button
            href='/'
            variant='ghost'
            className='self-start gap-2 -ml-4 mb-8 text-ink-muted hover:text-ink transition-colors'
          >
            <TbArrowLeft className='h-4 w-4' />
            Back to Home
          </Button>

          {/* Heading */}
          <div className='mb-8'>
            <h1 className='text-3xl font-extrabold text-ink tracking-tight font-heading'>
              {isSignIn ? 'Welcome Back' : 'Create Account'}
            </h1>
            <p className='mt-2 text-sm text-ink-muted'>
              {isSignIn
                ? 'Sign in to access your premium refurbished gear'
                : 'Join Pedie Tech for certified quality electronics'}
            </p>
          </div>

          {/* Tab Switcher */}
          <div
            role='tablist'
            aria-label='Authentication Options'
            className='grid grid-cols-2 p-1.5 bg-surface-variant rounded-full mb-8 relative border border-border/50'
          >
            <button
              id='tab-signin'
              role='tab'
              aria-selected={isSignIn}
              aria-controls='panel-signin'
              tabIndex={isSignIn ? 0 : -1}
              onClick={() => setActiveTab('signin')}
              className={`relative z-10 py-2.5 text-sm font-semibold rounded-full transition-colors ${
                isSignIn ? 'text-surface' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Sign In
            </button>
            <button
              id='tab-signup'
              role='tab'
              aria-selected={!isSignIn}
              aria-controls='panel-signup'
              tabIndex={!isSignIn ? 0 : -1}
              onClick={() => setActiveTab('signup')}
              className={`relative z-10 py-2.5 text-sm font-semibold rounded-full transition-colors ${
                !isSignIn ? 'text-surface' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Sign Up
            </button>
            {/* Animated Tab Background */}
            <motion.div
              layout
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className='absolute inset-y-1.5 w-[calc(50%-6px)] bg-ink rounded-full shadow-sm'
              style={{
                left: isSignIn ? '6px' : 'calc(50% + 2px)',
              }}
            />
          </div>

          {/* Interactive Form Switcher (Framer Motion) */}
          <div className='relative overflow-hidden min-h-[360px]'>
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
      <div className='relative hidden lg:flex items-center justify-center bg-surface-variant overflow-hidden select-none'>
        {/* Animated Image Transition */}
        <AnimatePresence mode='wait'>
          {isSignIn ? (
            <motion.div
              key='signin-img'
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.4 }}
              className='absolute inset-0 w-full h-full'
            >
              <Image
                src='/assets/auth/signin_cinematic.png'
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
              className='absolute inset-0 w-full h-full'
            >
              <Image
                src='/assets/auth/signup_cinematic.png'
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
        <div className='absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none' />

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
                className='glass max-w-md p-8 rounded-3xl'
              >
                <span className='inline-block px-3 py-1 text-xs font-bold text-white bg-primary rounded-full uppercase tracking-wider mb-3'>
                  The Pedie Promise
                </span>
                <h2 className='text-2xl font-bold text-white tracking-tight font-heading'>
                  premium tech. zero compromise.
                </h2>
                <p className='mt-2 text-sm text-gray-300 leading-relaxed'>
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
                className='glass max-w-md p-8 rounded-3xl'
              >
                <span className='inline-block px-3 py-1 text-xs font-bold text-white bg-badge-premium rounded-full uppercase tracking-wider mb-3'>
                  Certified Quality
                </span>
                <h2 className='text-2xl font-bold text-white tracking-tight font-heading'>
                  expertly restored. certified quality.
                </h2>
                <p className='mt-2 text-sm text-gray-300 leading-relaxed'>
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
