"use client"

import dynamic from "next/dynamic"
import { IconMenu2 } from "@tabler/icons-react"
import { create } from "zustand"
import { PublicCategoriesRow, PublicBrandsRow } from "@schemas/supazod"
import { Button } from "@/components/ui/button"

// 1. The Zustand State Manager
type MobileMenuState = {
  isOpen: boolean
  open: () => void
  close: () => void
}

export const useMobileMenuStore = create<MobileMenuState>(set => ({
  isOpen: false,
  open: () => {
    set({ isOpen: true })
  },
  close: () => {
    set({ isOpen: false })
  },
}))

// 2. The Dumb Trigger (Loads instantly)
export function MobileMenuTrigger({ className }: { className?: string }) {
  const open = useMobileMenuStore(s => s.open)

  return (
    <Button
      variant='ghost'
      size='icon'
      onClick={open}
      className={`shrink-0 rounded-full text-foreground transition-all hover:bg-muted hover:text-primary active:scale-95 ${
        className ?? "lg:hidden"
      }`}
      aria-label='Open mobile menu'
    >
      <IconMenu2 className='h-[18px] w-[18px]' />
    </Button>
  )
}

// 3. Lazy-Load the massive Mobile Drawer component
const DynamicMobileDrawer = dynamic(
  () => import("./mobile-drawer").then(mod => mod.MobileDrawer),
  { ssr: false }, // We NEVER need to SSR a hidden mobile menu!
)

const EMPTY_BRANDS: PublicBrandsRow[] = []

// 4. The Root Provider (Sits invisible in the Header)
export function MobileMenuRoot({
  categories,
  brands,
}: {
  categories: PublicCategoriesRow[]
  brands?: PublicBrandsRow[]
}) {
  const isOpen = useMobileMenuStore(s => s.isOpen)
  const close = useMobileMenuStore(s => s.close)

  if (!isOpen) return null

  let brandsToPass = EMPTY_BRANDS
  if (brands !== undefined) {
    brandsToPass = brands
  }

  return (
    <DynamicMobileDrawer
      isOpen={isOpen}
      onClose={close}
      categories={categories}
      brands={brandsToPass}
    />
  )
}
