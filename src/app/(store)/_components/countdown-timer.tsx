"use client"

import { useEffect, useState } from "react"

type CountdownTimerProps = {
  endsAt: string // ISO timestamp from collection.ends_at
}

export function CountdownTimer({ endsAt }: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<string>("")

  useEffect(() => {
    const targetDate = new Date(endsAt).getTime()

    const updateTimer = () => {
      const now = Date.now()
      const difference = targetDate - now

      if (difference <= 0) {
        setTimeLeft("EXPIRED")
        return
      }

      const hours = Math.floor(difference / (1000 * 60 * 60))
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((difference % (1000 * 60)) / 1000)

      const formattedHours = hours.toString().padStart(2, "0")
      const formattedMinutes = minutes.toString().padStart(2, "0")
      const formattedSeconds = seconds.toString().padStart(2, "0")

      setTimeLeft(
        `ENDS IN ${formattedHours}:${formattedMinutes}:${formattedSeconds}`,
      )
    }

    updateTimer()
    const timer = setInterval(updateTimer, 1000)

    return () => {
      clearInterval(timer)
    }
  }, [endsAt])

  if (!timeLeft) return null
  if (timeLeft === "EXPIRED") return null

  return (
    <span className='rounded-full bg-destructive/15 px-3 py-1 text-xs font-black tracking-wider text-destructive animate-pulse'>
      {timeLeft}
    </span>
  )
}
