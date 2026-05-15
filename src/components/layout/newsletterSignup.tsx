'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { TbArrowRight, TbCheck, TbLoader2, TbX } from 'react-icons/tb'

export function NewsletterSignup() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<
    'idle' | 'loading' | 'success' | 'error'
  >('idle')
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const scheduleReset = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => setStatus('idle'), 3000)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return

    setStatus('loading')
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })

      if (!res.ok) {
        setStatus('error')
        scheduleReset()
        return
      }

      setStatus('success')
      setEmail('')
      scheduleReset()
    } catch {
      setStatus('error')
      scheduleReset()
    }
  }

  return (
    <div className='w-full'>
      {/* Upgraded Typography to match the new Footer design system */}
      <h4 className='mb-2 text-xs font-bold uppercase tracking-widest text-ink'>
        Stay Updated
      </h4>
      <p className='mb-4 text-sm text-ink-muted'>
        Get the latest deals and new arrivals in your inbox.
      </p>

      {/* The Apple-style "Nested Pill" Form */}
      <form
        onSubmit={handleSubmit}
        className='group relative flex w-full items-center overflow-hidden rounded-full border border-border bg-surface shadow-sm transition-all hover:border-border/80 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20'
      >
        <label htmlFor='footer-newsletter-email' className='sr-only'>
          Email address
        </label>

        {/* Input stretches to fill, but has right-padding to prevent text hiding behind the button */}
        <input
          id='footer-newsletter-email'
          type='email'
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder='Enter your email'
          className='h-12 flex-1 bg-transparent pl-5 pr-32 text-sm text-ink placeholder:text-ink-muted focus:outline-none'
          required
          disabled={status === 'loading' || status === 'success'}
        />

        {/* Absolute positioned nested button */}
        <div className='absolute bottom-1.5 right-1.5 top-1.5'>
          <button
            type='submit'
            disabled={status === 'loading' || status === 'success'}
            className={`flex h-full w-28 items-center justify-center rounded-full text-sm font-bold text-surface transition-all active:scale-95 disabled:pointer-events-none ${
              status === 'error'
                ? 'bg-red-500' // Fail-safe red if you don't have bg-error configured
                : 'bg-primary hover:bg-primary/90'
            }`}
          >
            {/* Framer Motion smoothly morphs the button contents based on fetch status */}
            <AnimatePresence mode='wait'>
              {status === 'loading' && (
                <motion.div
                  key='loading'
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.15 }}
                >
                  <TbLoader2 className='h-5 w-5 animate-spin' />
                </motion.div>
              )}
              {status === 'success' && (
                <motion.div
                  key='success'
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.15 }}
                  className='flex items-center gap-1.5'
                >
                  <TbCheck className='h-5 w-5' />
                  <span>Done</span>
                </motion.div>
              )}
              {status === 'error' && (
                <motion.div
                  key='error'
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.15 }}
                  className='flex items-center gap-1.5'
                >
                  <TbX className='h-5 w-5' />
                  <span>Error</span>
                </motion.div>
              )}
              {status === 'idle' && (
                <motion.div
                  key='idle'
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.15 }}
                  className='flex items-center gap-1.5'
                >
                  Join{' '}
                  <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-0.5' />
                </motion.div>
              )}
            </AnimatePresence>
          </button>
        </div>
      </form>
    </div>
  )
}
