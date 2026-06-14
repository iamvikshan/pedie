'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Identicon } from '@components/ui/identicon'
import { UserDropdownMenu } from '@/components/account/UserAnchor'
import { springTransition } from '@lib/motion'
import type { Database } from '@app-types/database'

type ProfileRow = Database['public']['Tables']['profiles']['Row']

interface AdminUserMenuDropdownProps {
  profile: ProfileRow
}

export function AdminUserMenuDropdown({ profile }: AdminUserMenuDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (target && !target.isConnected) return

      if (menuRef.current && !menuRef.current.contains(target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  return (
    <div className='relative' ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className='flex h-8 w-8 items-center justify-center rounded-full overflow-hidden transition-transform duration-150 active:scale-95 outline-none focus:ring-1 focus:ring-border focus:ring-offset-1'
        aria-label='Admin user profile dropdown'
        aria-expanded={isOpen}
      >
        <Identicon
          seed={profile.id || profile.first_name || 'pedie'}
          size={32}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={springTransition}
            className='absolute right-0 mt-2 w-64 bg-surface border border-border rounded-xl overflow-hidden shadow-xl z-50 origin-top-right'
          >
            <UserDropdownMenu
              profile={profile}
              onClose={() => setIsOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
