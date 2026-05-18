'use client'

import { useEffect } from 'react'
import { useToastStore } from '@lib/store/toastStore'

export function BetaWarning() {
  const addToast = useToastStore(s => s.addToast)

  useEffect(() => {
    // Check if we've already shown the warning this session
    const hasSeenWarning = sessionStorage.getItem('pedie_beta_warning')

    if (!hasSeenWarning) {
      // Fire the toast on initial load
      addToast({
        title: 'Welcome to Pedie 2.0 (Beta)',
        description:
          'We are currently under active development. Some features or links may be incomplete.',
        type: 'info',
        duration: 20000, // Leave it up a bit longer to ensure they read it
      })

      // Flag the session so it doesn't pop up again on refresh or navigation
      sessionStorage.setItem('pedie_beta_warning', 'true')
    }
  }, [addToast])

  // This component renders absolutely nothing to the DOM
  return null
}
