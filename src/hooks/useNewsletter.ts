'use client'

import { useState, useRef, useEffect } from 'react'

import type { NewsletterStatus } from '@app-types/ui/components'

export function useNewsletter() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<NewsletterStatus>('idle')
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const scheduleReset = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => {
      setStatus('idle')
    }, 3000)
  }

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return

    setStatus('loading')
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })

      if (!res.ok) throw new Error('Failed to subscribe')

      setStatus('success')
      setEmail('')
      scheduleReset()
    } catch (err) {
      console.error('[useNewsletter] subscription failed:', err)
      setStatus('error')
      scheduleReset()
    }
  }

  return { email, setEmail, status, subscribe }
}
