'use client'

import dynamic from 'next/dynamic'
import { TbMenu2 } from 'react-icons/tb'
import { create } from 'zustand'
import type { CategoryWithChildren } from '@app-types/product'
import type { Brand } from '@app-types/product' // V2.1: Use the central type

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
    <button
      onClick={open}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink transition-all hover:bg-surface-variant hover:text-primary active:scale-95 ${
        className || 'lg:hidden'
      }`}
      aria-label='Open mobile menu'
    >
      <TbMenu2 className='h-[18px] w-[18px]' />
    </button>
  )
}

// 3. Lazy-Load the massive Mobile Drawer component
const DynamicMobileDrawer = dynamic(
  () => import('./mobileDrawer').then(mod => mod.MobileDrawer),
  { ssr: false } // We NEVER need to SSR a hidden mobile menu!
)

// 4. The Root Provider (Sits invisible in the Header)
export function MobileMenuRoot({
  categoryTree, // Swapped from `categories`
  brands,
}: {
  categoryTree: CategoryWithChildren[]
  brands?: Brand[]
}) {
  const isOpen = useMobileMenuStore(s => s.isOpen)
  const close = useMobileMenuStore(s => s.close)

  if (!isOpen) return null

  return (
    <DynamicMobileDrawer
      isOpen={isOpen}
      onClose={close}
      categoryTree={categoryTree}
      brands={brands || []}
    />
  )
}
