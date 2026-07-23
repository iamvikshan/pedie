import { create } from "zustand"

/**
 * Maps an offer_id currently in the bag → its order_item_id (used to remove it).
 * Seeded from the server-rendered bags (BagContentsSync) so the PDP CTA can flip
 * to "Remove" — and undo the add — without any client-side bag fetch. Kept in
 * sync by revalidation: every add/remove revalidates the store layout, which
 * re-renders BagContentsSync with the fresh map.
 */
export type BagContentsState = {
  offerToItem: Record<string, string>
  setContents: (map: Record<string, string>) => void
}

export const useBagContentsStore = create<BagContentsState>()(set => ({
  offerToItem: {},
  setContents: map => {
    set({ offerToItem: map })
  },
}))
