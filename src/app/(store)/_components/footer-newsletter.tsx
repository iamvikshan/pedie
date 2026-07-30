"use client"

import { useCallback } from "react"
import type { SyntheticEvent } from "react"
import { TbArrowRight } from "react-icons/tb"
import { useNewsletter } from "@/hooks/useNewsletter"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@components/ui/input-group"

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

      <form onSubmit={handleSubmit} className='w-full max-w-md'>
        <label htmlFor='footer-newsletter-email' className='sr-only'>
          Email address
        </label>
        <InputGroup>
          <InputGroupInput
            id='footer-newsletter-email'
            type='email'
            value={email}
            onChange={handleEmailChange}
            placeholder='Enter your email address'
            required
            disabled={status === "loading" || status === "success"}
          />
          <InputGroupAddon align='inline-end'>
            <Button type='submit' size='xs' loading={status === "loading"}>
              {status === "success" ? "Done" : "Sign up"}
              <TbArrowRight data-icon='inline-end' />
            </Button>
          </InputGroupAddon>
        </InputGroup>
      </form>
    </div>
  )
}
