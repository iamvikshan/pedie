import { z } from "zod"
import { publicVwStorefrontCartItemsRowSchema } from "@schemas/supazod"

// Bag Zustand Store
export type BagStore = {
  items: z.infer<typeof publicVwStorefrontCartItemsRowSchema>[]
  isOpen: boolean
  openBag: () => void
  closeBag: () => void
  addOffer: (offerId: string, quantity?: number) => void
  removeOffer: (offerId: string) => void
  clearBag: () => void
  hasOffer: (offerId: string) => boolean
  getTotal: () => number
  getDepositTotal: () => number
  getItemCount: () => number
}

// Toast Zustand Store
export type ToastType = "success" | "error" | "info" | "warning"

export type Toast = {
  id: string
  title: string
  description?: string
  type?: ToastType
  duration?: number
}

export type ToastState = {
  toasts: Toast[]
  addToast: (toast: Omit<Toast, "id">) => void
  dismissToast: (id: string) => void
}
