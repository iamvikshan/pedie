import { create } from "zustand"

export type BagOverlayState = {
  isOpen: boolean
  openBag: () => void
  closeBag: () => void
}

export const useBagStore = create<BagOverlayState>()(set => ({
  isOpen: false,
  openBag: () => {
    set({ isOpen: true })
  },
  closeBag: () => {
    set({ isOpen: false })
  },
}))
