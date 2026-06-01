import { create } from 'zustand'

interface FilterState {
  isFiltering: boolean
  setIsFiltering: (state: boolean) => void
}

export const useFilterStore = create<FilterState>(set => ({
  isFiltering: false,
  setIsFiltering: isFiltering => set({ isFiltering }),
}))
