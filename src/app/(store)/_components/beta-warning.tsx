"use client"

import { useEffect } from "react"
import { toastManager } from "@components/ui/toast"

export function BetaWarning() {
  useEffect(() => {
    // Check if we've already shown the warning this session
    const hasSeenWarning = sessionStorage.getItem("pedie_beta_warning")

    if (!hasSeenWarning) {
      // Fire the toast on initial load
      toastManager.add({
        title: "Welcome to Pedie 3.0 (Beta)",
        description:
          "We are currently under active development. Some features or links may be incomplete.",
        type: "info",
        timeout: 20000, // Leave it up a bit longer to ensure they read it
      })

      // Flag the session so it doesn't pop up again on refresh or navigation
      sessionStorage.setItem("pedie_beta_warning", "true")
    }
  }, [])

  // This component renders absolutely nothing to the DOM
  return null
}
