"use client"

import { api } from "@lib/api/client"
import { useState, useRef, useEffect } from "react"

export function useNewsletter() {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle")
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
      setStatus("idle")
    }, 3000)
  }

  const subscribe = async (e: Event) => {
    e.preventDefault()
    if (!email) return

    setStatus("loading")
    try {
      const res: Pick<Response, "ok" | "status" | "json"> =
        await api.api.newsletter.$post({ json: { email } })

      if (!res.ok) throw new Error("Failed to subscribe")

      setStatus("success")
      setEmail("")
      scheduleReset()
    } catch (err) {
      console.error("[useNewsletter] subscription failed:", err)
      setStatus("error")
      scheduleReset()
    }
  }

  return { email, setEmail, status, subscribe }
}
