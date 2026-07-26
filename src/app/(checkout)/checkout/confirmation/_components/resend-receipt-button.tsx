"use client"

import { useCallback, useRef, useState } from "react"
import { TbMailForward } from "react-icons/tb"
import { Button } from "@components/ui/banned-button"
import { resendPaymentReceipt } from "@lib/actions/notifications"

export function ResendReceiptButton({ orderId }: { orderId: string }) {
  const [isSending, setIsSending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const startCooldown = useCallback((seconds: number) => {
    setCooldown(seconds)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setCooldown(current => {
        if (current <= 1) {
          if (timerRef.current) clearInterval(timerRef.current)
          return 0
        }
        return current - 1
      })
    }, 1000)
  }, [])

  const resend = useCallback(async () => {
    setIsSending(true)
    setMessage(null)
    try {
      const res = await resendPaymentReceipt(orderId)
      if (res.success) {
        setIsError(false)
        setMessage("Sent — check your inbox (and spam) in a moment.")
        startCooldown(60)
      } else {
        setIsError(true)
        setMessage(res.error)
        if (res.retryAfterSeconds) startCooldown(res.retryAfterSeconds)
      }
    } catch {
      setIsError(true)
      setMessage("Something went wrong. Please try again shortly.")
    } finally {
      setIsSending(false)
    }
  }, [orderId, startCooldown])

  const handleClick = useCallback(() => {
    void resend()
  }, [resend])

  return (
    <div className='space-y-2'>
      <Button
        variant='ghost'
        size='sm'
        onClick={handleClick}
        disabled={isSending || cooldown > 0}
        status={isSending ? "loading" : "idle"}
        loadingText='Sending…'
        leadingIcon={<TbMailForward className='h-4 w-4' />}
        className='text-primary hover:bg-primary/10'
      >
        {cooldown > 0 ? `Resend available in ${cooldown}s` : "Resend receipt"}
      </Button>
      {message && (
        <p className={`text-xs ${isError ? "text-error" : "text-success"}`}>
          {message}
        </p>
      )}
    </div>
  )
}
