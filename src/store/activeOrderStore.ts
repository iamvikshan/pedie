import { create } from "zustand"
import { useEffect, useState } from "react"

export type ActiveOrderOverlayState = {
  isOpen: boolean
  openActiveOrderDrawer: () => void
  closeActiveOrderDrawer: () => void
}

export const useActiveOrderStore = create<ActiveOrderOverlayState>()(set => ({
  isOpen: false,
  openActiveOrderDrawer: () => {
    set({ isOpen: true })
  },
  closeActiveOrderDrawer: () => {
    set({ isOpen: false })
  },
}))

export function useHasHydrated() {
  const [hasHydrated, setHasHydrated] = useState(false)
  useEffect(() => {
    setHasHydrated(true)
  }, [])
  return hasHydrated
}
