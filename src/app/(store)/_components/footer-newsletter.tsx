"use client"

import { useCallback } from "react"
import type { SyntheticEvent } from "react"
import { IconArrowRight } from "@tabler/icons-react"
import { useNewsletter } from "@/hooks/useNewsletter"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function FooterNewsletter() {
  const { email, setEmail, status, subscribe } = useNewsletter()

  const handleSubmit = useCallback(
    (e: SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault()
      void subscribe(e.nativeEvent)
    },
    [subscribe],
  )

  const handleEmailChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setEmail(e.target.value)
    },
    [setEmail],
  )

  return (
    <div className='flex w-full flex-col gap-6 border-b border-border/50 pb-10 md:flex-row md:items-center md:justify-between'>
      {/* Upgraded Pedie 2.0 Copy */}
      <div className='max-w-md'>
        <h3 className='mb-2 text-xl font-extrabold tracking-tight text-foreground'>
          Get first access to premium drops.
        </h3>
        <p className='text-sm text-muted-foreground'>
          Join the Pedie community for early restock alerts, exclusive flash
          sales, and tips to maximize your tech.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className='group relative flex w-full max-w-md items-center overflow-hidden rounded-full border border-border bg-card shadow-xs transition-all hover:border-border/80 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20'
      >
        <label htmlFor='footer-newsletter-email' className='sr-only'>
          Email address
        </label>
        <Input
          id='footer-newsletter-email'
          type='email'
          value={email}
          onChange={handleEmailChange}
          placeholder='Enter your email address'
          className='h-12 flex-1 border-none bg-transparent pl-5 pr-32 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-0'
          required
          disabled={status === "loading" || status === "success"}
        />

        <div className='absolute bottom-1.5 right-1.5 top-1.5'>
          <Button
            type='submit'
            loading={status === "loading"}
            className='h-full w-28 !px-0 gap-1'
          >
            {status === "success" ? "Done" : "Sign up"}
            <IconArrowRight className='size-4 transition-transform group-hover:translate-x-0.5' />
          </Button>
        </div>
      </form>
    </div>
  )
}
