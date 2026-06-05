import type { Listing } from '../product'

// Bag Zustand Store
export interface BagStore {
  items: Listing[]
  isOpen: boolean
  openBag: () => void
  closeBag: () => void
  addListing: (listing: Listing) => void
  removeListing: (listingId: string) => void
  clearBag: () => void
  hasListing: (listingId: string) => boolean
  getTotal: () => number
  getDepositTotal: () => number
  getItemCount: () => number
}

// Toast Zustand Store
export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface Toast {
  id: string
  title: string
  description?: string
  type?: ToastType
  duration?: number
}

export interface ToastState {
  toasts: Toast[]
  addToast: (toast: Omit<Toast, 'id'>) => void
  dismissToast: (id: string) => void
}
