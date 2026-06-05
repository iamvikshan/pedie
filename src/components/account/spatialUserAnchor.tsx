'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import { TbLogout, TbSettings } from 'react-icons/tb'
import { createClient } from '@lib/supabase/client'
import { getLordBannerGradient } from '@lib/utils/identicon'
import { Identicon } from '@components/ui/identicon'
import { ThemeToggle } from '@components/ui/themeToggle'
import { GlassDock } from '@components/ui/glassDock'
import { springTransition } from '@lib/motion'
import type { Database } from '@app-types/database'

type ProfileRow = Database['public']['Tables']['profiles']['Row']

interface SpatialUserAnchorProps {
  profile: ProfileRow
}

export function SpatialUserAnchor({ profile }: SpatialUserAnchorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const anchorRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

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

  const handleSignOut = async () => {
    try {
      const supabase = createClient()
      await supabase.auth.signOut()
      setIsOpen(false)
      router.push('/')
      router.refresh()
    } catch (err) {
      console.error('Sign-out failed:', err)
    }
  }

  const seed = profile.id || profile.first_name || 'pedie'
  const bannerGradient = getLordBannerGradient(seed)

  const getRoleTintClass = () => {
    switch (profile.role) {
      case 'admin':
        return 'bg-purple-600/30'
      case 'support':
        return 'bg-green-600/30'
      case 'editor':
        return 'bg-blue-600/30'
      default:
        return 'bg-transparent'
    }
  }

  const memberYear = profile.created_at
    ? new Date(profile.created_at).getFullYear()
    : new Date().getFullYear()

  return (
    <div
      className='fixed top-4 right-4 md:top-auto md:bottom-6 md:left-6 md:right-auto z-50'
      ref={anchorRef}
    >
      {/* Trigger */}
      <GlassDock className='rounded-full !p-1 flex items-center justify-center'>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className='flex h-8 w-8 items-center justify-center rounded-full overflow-hidden transition-transform duration-150 active:scale-95 outline-none focus-visible:ring-0'
          aria-label='User profile anchor'
          aria-expanded={isOpen}
        >
          <Identicon seed={seed} size={32} />
        </button>
      </GlassDock>

      {/* Popover Card */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={springTransition}
            className='absolute top-12 right-0 md:top-auto md:bottom-14 md:left-0 md:right-auto origin-top-right md:origin-bottom-left w-80 bg-surface border border-border/50 rounded-3xl overflow-hidden shadow-2xl z-50'
          >
            {/* Header with Lord Banner */}
            <div
              className='h-28 relative w-full'
              style={{ background: bannerGradient }}
            >
              {/* Role tint overlay */}
              <div
                className={`absolute inset-0 mix-blend-multiply ${getRoleTintClass()}`}
              />

              {/* Overlapping Identicon */}
              <Identicon
                seed={seed}
                size={56}
                className='absolute -bottom-6 left-6 border-4 border-surface'
              />
            </div>

            {/* Body */}
            <div className='px-6 pt-8 pb-4 flex flex-col gap-1'>
              <p className='text-lg font-bold text-ink'>
                {profile.first_name || 'User'}
              </p>
              <p
                className='text-sm text-ink-muted truncate'
                title={profile.email || ''}
              >
                {profile.email || ''}
              </p>
              <p className='text-xs text-ink-muted mt-1'>
                Member since {memberYear}
              </p>
            </div>

            {/* Footer */}
            <div className='px-4 py-3 bg-surface-variant flex items-center justify-between border-t border-border/50'>
              <div className='flex items-center gap-2'>
                {/* Settings Link */}
                <Link
                  href='/account/settings'
                  onClick={() => setIsOpen(false)}
                  className='flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-variant hover:text-ink transition-colors'
                  aria-label='Settings'
                >
                  <TbSettings className='h-5 w-5' />
                </Link>
                {/* Theme Toggle */}
                <ThemeToggle />
              </div>

              {/* Sign Out Button */}
              <button
                onClick={handleSignOut}
                className='flex items-center gap-2 text-error hover:bg-error/10 px-3 py-1.5 rounded-xl font-medium transition-colors text-sm'
                aria-label='Sign out'
              >
                <TbLogout className='h-4 w-4' />
                <span>Sign Out</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
