'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import { TbLogout, TbSettings } from 'react-icons/tb'
import { createClient } from '@lib/supabase/client'
import { Identicon } from '@components/ui/identicon'
import { ThemeToggle } from '@components/ui/themeToggle'
import { GlassDock } from '@components/ui/glassDock'
import { springTransition } from '@lib/motion'
import { useToastStore } from '@/store/toastStore'
import type { Database } from '@app-types/database'

type ProfileRow = Database['public']['Tables']['profiles']['Row']

export interface UserDropdownMenuProps {
  profile: ProfileRow
  onClose: () => void
}

export function UserDropdownMenu({ profile, onClose }: UserDropdownMenuProps) {
  const router = useRouter()
  const addToast = useToastStore(state => state.addToast)

  const handleSignOut = async () => {
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      onClose()
      router.push('/')
      router.refresh()
    } catch (err) {
      console.error('Sign-out failed:', err)
      addToast({
        type: 'error',
        title: 'Sign out failed',
        description:
          err instanceof Error
            ? err.message
            : 'Please check your connection and try again.',
      })
    }
  }

  const seed = profile.id || profile.first_name || 'pedie'

  return (
    <>
      <div className='flex items-center gap-3 p-4 border-b border-border/50 bg-surface'>
        <Identicon
          className='rounded-full border border-border/50'
          seed={seed}
          size={36}
        />
        <div className='flex flex-col min-w-0'>
          <span className='text-sm font-bold text-ink truncate'>
            {profile.first_name || 'User'}
          </span>
          <span className='text-xs text-ink-muted truncate'>
            {profile.email || ''}
          </span>
        </div>
      </div>

      <div className='p-2 flex flex-col gap-1'>
        <Link
          href='/account/settings'
          onClick={onClose}
          className='flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-surface-variant transition-colors text-sm font-medium text-ink'
        >
          <TbSettings className='h-4 w-4 text-ink-muted' /> Settings
        </Link>
        <ThemeToggle variant='menuRow' />
        <div className='h-px bg-border/50 my-1 mx-2' />
        <button
          onClick={handleSignOut}
          className='flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-error/10 text-error transition-colors text-sm font-medium w-full text-left'
        >
          <TbLogout className='h-4 w-4' /> Sign Out
        </button>
      </div>
    </>
  )
}

interface SpatialUserAnchorProps {
  profile: ProfileRow
}

export function SpatialUserAnchor({ profile }: SpatialUserAnchorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const anchorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (target && !target.isConnected) return

      if (anchorRef.current && !anchorRef.current.contains(target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  return (
    <div
      className='fixed top-4 right-4 md:top-auto md:bottom-6 md:left-6 md:right-auto z-50'
      ref={anchorRef}
    >
      <GlassDock className='rounded-full !p-1 flex items-center justify-center'>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className='flex h-8 w-8 items-center justify-center rounded-full overflow-hidden transition-transform duration-150 active:scale-95 outline-none focus-visible:ring-0'
          aria-label='User profile anchor'
          aria-expanded={isOpen}
        >
          <Identicon
            seed={profile.id || profile.first_name || 'pedie'}
            size={32}
          />
        </button>
      </GlassDock>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={springTransition}
            className='absolute top-12 right-0 md:top-auto md:bottom-14 md:left-0 md:right-auto origin-top-right md:origin-bottom-left w-64 bg-surface/95 backdrop-blur-xl border border-border/50 rounded-2xl overflow-hidden shadow-2xl z-50'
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
