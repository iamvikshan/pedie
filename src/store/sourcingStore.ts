import { create } from 'zustand'
import type { ConditionGrade } from '@app-types/product'
import { generateId } from '@/store/toastStore'

export type StagedListing = {
  id: string
  product_id: string
  product_slug: string
  brand_slug: string
  title: string
  condition: ConditionGrade
  color: string | null
  color_family: string | null
  storage: string | null
  battery_health: number | null
  landed_cost: number
  retail_price: number
  images: string[]
  source: string
  source_url: string | null
  price_usd: number // Explicitly tracking raw source value for auditability
}

type SourcingState = {
  stagedListings: StagedListing[]
  addListings: (listings: Omit<StagedListing, 'id'>[]) => void
  removeListing: (id: string) => void
  updateListing: (id: string, updates: Partial<StagedListing>) => void
  clearStaging: () => void
}

export const useSourcingStore = create<SourcingState>(set => ({
  stagedListings: [],

  addListings: listings => {
    set(state => ({
      stagedListings: [
        ...state.stagedListings,
        ...listings.map(l => ({ ...l, id: generateId() })),
      ],
    }))
  },

  removeListing: id => {
    set(state => ({
      stagedListings: state.stagedListings.filter(l => l.id !== id),
    }))
  },

  updateListing: (id, updates) => {
    set(state => ({
      stagedListings: state.stagedListings.map(l =>
        l.id === id ? { ...l, ...updates } : l
      ),
    }))
  },

  clearStaging: () => {
    set({ stagedListings: [] })
  },
}))
