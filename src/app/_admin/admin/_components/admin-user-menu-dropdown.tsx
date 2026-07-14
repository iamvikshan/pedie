"use client"

import { UserDropdownMenu } from "@/components/ui/user-anchor"
import { useDismiss } from "@/hooks/useDismiss"
import type { Profile } from "@app-types/banned/crm"
import { Identicon } from "@components/ui/identicon"
import { springTransition } from "@lib/motion"
import { AnimatePresence, motion } from "motion/react"
import { useRef, useState } from "react"

type AdminUserMenuDropdownProps = {
  profile: Profile
}

export function AdminUserMenuDropdown({ profile }: AdminUserMenuDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useDismiss({
    isOpen,
    onClose: () => {
      setIsOpen(false)
    },
    lockScroll: false,
    containerRef: menuRef,
  })

  return (
    <div className='relative' ref={menuRef}>
      <button
        onClick={() => {
          setIsOpen(!isOpen)
        }}
        className='flex h-8 w-8 items-center justify-center rounded-full overflow-hidden transition-transform duration-150 active:scale-95 outline-none focus:ring-1 focus:ring-border focus:ring-offset-1'
        aria-label='Admin user profile dropdown'
        aria-expanded={isOpen}
      >
        <Identicon seed={profile.id} size={32} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={springTransition}
            className='absolute right-0 mt-2 w-64 bg-surface border border-border rounded-3xl overflow-hidden shadow-xl z-50 origin-top-right'
          >
            <UserDropdownMenu
              profile={profile}
              onClose={() => {
                setIsOpen(false)
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
