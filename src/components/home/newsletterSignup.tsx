'use client'

import { Button } from '@components/ui/button'
import { TbMailFilled, TbArrowRight } from 'react-icons/tb'
import { useNewsletter } from '@/hooks/useNewsletter'

export function NewsletterSignup() {
  const { email, setEmail, status, subscribe } = useNewsletter()

  return (
    <section className='w-full pedie-container'>
      <div className='relative overflow-hidden rounded-[2.5rem] bg-ink px-6 py-16 text-center shadow-2xl md:px-16 md:py-20'>
        <div className='absolute -left-24 -top-24 h-64 w-64 rounded-full bg-primary/20 blur-[100px]' />
        <div className='absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-primary/20 blur-[100px]' />

        <div className='relative z-10 mx-auto flex max-w-2xl flex-col items-center'>
          <div className='mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-surface/10 text-surface backdrop-blur-md'>
            <TbMailFilled className='h-8 w-8' />
          </div>

          <h2 className='mb-4 text-3xl font-extrabold tracking-tight text-surface md:text-5xl'>
            Never miss a <span className='text-primary'>flash sale.</span>
          </h2>

          <p className='mb-10 text-lg text-surface/70'>
            Join the Pedie Inner Circle. Get exclusive early access to restocks,
            crazy discounts, and tech tips straight to your inbox.
          </p>

          {/* Stealing the Nested Pill layout logic for desktop sizes */}
          <form
            onSubmit={subscribe}
            className='group relative flex w-full max-w-md items-center overflow-hidden rounded-full border border-surface/20 bg-surface/10 shadow-inner transition-all focus-within:border-primary/50 focus-within:bg-surface/20 focus-within:ring-2 focus-within:ring-primary/50'
          >
            <input
              type='email'
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder='name@example.com'
              required
              disabled={status === 'loading' || status === 'success'}
              className='h-14 flex-1 bg-transparent pl-6 pr-36 text-sm text-surface placeholder:text-surface/50 focus:outline-none'
            />

            <div className='absolute bottom-1.5 right-1.5 top-1.5'>
              <Button
                type='submit'
                variant='primary'
                status={status}
                successText='Welcome!'
                className='h-14 w-full sm:h-12 sm:w-auto shrink-0 shadow-lg shadow-primary/20'
              >
                Subscribe{' '}
                <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-0.5' />
              </Button>
            </div>
          </form>

          <p className='mt-4 text-xs text-surface/40'>
            We respect your inbox. Unsubscribe at any time.
          </p>
        </div>
      </div>
    </section>
  )
}
