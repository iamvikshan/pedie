import type { BagStore } from '@app-types/ui/store'
import { calculateDeposit } from '@/lib/pricing'
import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useBagStore = create<BagStore>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,

      openBag: () => set({ isOpen: true }),
      closeBag: () => set({ isOpen: false }),

      addListing: listing => {
        if (listing.status === 'sold' || listing.status === 'reserved') return
        if (
          listing.listing_type === 'referral' ||
          listing.listing_type === 'affiliate'
        )
          return

        const { items } = get()
        if (items.some(item => item.id === listing.id)) return

        set({ items: [...items, listing], isOpen: true })
      },

      removeListing: listingId => {
        set({
          items: get().items.filter(item => item.id !== listingId),
        })
      },

      clearBag: () => set({ items: [] }),

      hasListing: listingId => get().items.some(item => item.id === listingId),

      getTotal: () =>
        get().items.reduce((sum, item) => sum + item.effective_price_kes, 0),

      getDepositTotal: () =>
        get()
          .items.filter(item => item.listing_type === 'preorder')
          .reduce(
            (sum, item) => sum + calculateDeposit(item.effective_price_kes),
            0
          ),

      getItemCount: () => get().items.length,
    }),
    {
      name: 'pedie-bag',
      skipHydration: true,
      partialize: state => ({ items: state.items }),
    }
  )
)

export function useHasHydrated() {
  return useSyncExternalStore(
    callback => useBagStore.persist.onFinishHydration(callback),
    () => useBagStore.persist.hasHydrated(),
    () => false
  )
}
