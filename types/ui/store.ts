import type { Listing } from '../product'

// Cart Zustand Store
export interface CartStore {
  items: Listing[]
  isOpen: boolean
  openCart: () => void
  closeCart: () => void
  addListing: (listing: Listing) => void
  removeListing: (listingId: string) => void
  clearCart: () => void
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

// Wishlist Context
export interface WishlistContextValue {
  isInWishlist: (productId: string) => boolean
  toggleWishlist: (productId: string) => Promise<void>
  loading: boolean
}
