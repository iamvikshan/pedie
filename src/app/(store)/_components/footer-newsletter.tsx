"use client"

import { useCallback } from "react"
import type { SyntheticEvent } from "react"
import { IconArrowRight } from "@tabler/icons-react"
import { useNewsletter } from "@/hooks/useNewsletter"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"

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

      {/*
        A field with a button inside it is `InputGroup`, which has been sitting
        in `components/ui` unused while this form hand-rolled the same thing:
        `pr-32` reserving space for a button positioned absolutely over it,
        `!px-0` fighting the button's own padding back off, and a focus ring
        faked on the FORM with `focus-within:` because the real input's ring had
        been switched off. Three workarounds holding up a fourth.

        The primitive owns all of it — the addon reserves its own space, so no
        magic number goes stale when the label changes length, and the ring is
        driven by `has-[[data-slot=input-group-control]:focus-visible]`, i.e.
        keyboard focus rather than any focus, which is what `focus-within` got
        wrong: clicking the field also lit the ring.
      */}
      <form onSubmit={handleSubmit} className='w-full max-w-md'>
        <label htmlFor='footer-newsletter-email' className='sr-only'>
          Email address
        </label>
        <InputGroup className='h-12 rounded-full'>
          <InputGroupInput
            id='footer-newsletter-email'
            type='email'
            value={email}
            onChange={handleEmailChange}
            placeholder='Enter your email address'
            className='pl-5'
            required
            disabled={status === "loading" || status === "success"}
          />
          <InputGroupAddon align='inline-end'>
            <InputGroupButton
              type='submit'
              variant='default'
              size='sm'
              loading={status === "loading"}
              className='h-8 gap-1 rounded-full px-4'
            >
              {status === "success" ? "Done" : "Sign up"}
              <IconArrowRight className='size-4' aria-hidden='true' />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
    </div>
  )
}
