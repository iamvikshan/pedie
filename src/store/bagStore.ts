import { create } from "zustand"
import { useEffect, useState } from "react"

export type BagOverlayState = {
  isOpen: boolean
  openBagDrawer: () => void
  closeBagDrawer: () => void
}

export const useBagStore = create<BagOverlayState>()(set => ({
  isOpen: false,
  openBagDrawer: () => {
    set({ isOpen: true })
  },
  closeBagDrawer: () => {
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
