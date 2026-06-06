'use client'

import { useBagStore } from '@lib/bag/store'
import { useEffect } from 'react'

export function BagHydration() {
  useEffect(() => {
    useBagStore.persist.rehydrate()
  }, [])
  return null
}
