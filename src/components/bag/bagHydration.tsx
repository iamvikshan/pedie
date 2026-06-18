"use client"

import { useBagStore } from "@lib/bag/store"
import { useEffect } from "react"

export function BagHydration() {
  useEffect(() => {
    const res = useBagStore.persist.rehydrate()
    if (res instanceof Promise) {
      res.catch((err: unknown) => {
        console.error("Shopping bag state hydration failed:", err)
      })
    }
  }, [])
  return null
}
