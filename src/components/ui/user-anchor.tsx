"use client"

import { useDismiss } from "@/hooks/useDismiss"
import { useToastStore } from "@/store/toastStore"
import type { PublicProfilesRow } from "@schemas/supazod"
import { GlassDock } from "@components/ui/glass-dock"
import { Identicon } from "@components/ui/identicon"
import { ThemeToggle } from "@components/ui/theme-toggle"
import { popoverVariants, springTransition } from "@lib/motion"
import { createClient } from "@lib/supabase/client"
import { AnimatePresence, motion } from "motion/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useRef, useState } from "react"
import { IconLogout, IconSettings } from "@tabler/icons-react"

export type UserDropdownMenuProps = {
  profile: PublicProfilesRow
  onClose: () => void
}

export function UserDropdownMenu({ profile, onClose }: UserDropdownMenuProps) {
  const router = useRouter()
  const addToast = useToastStore(state => state.addToast)

  const handleSignOut = useCallback(async () => {
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      onClose()
      router.push("/")
      router.refresh()
    } catch (err) {
      console.error("Sign-out failed:", err)
      addToast({
        type: "error",
        title: "Sign out failed",
        description:
          err instanceof Error
            ? err.message
            : "Please check your connection and try again.",
      })
    }
  }, [onClose, router, addToast])

  const handleSignOutClick = useCallback(() => {
    void handleSignOut()
  }, [handleSignOut])

  const seed = profile.id

  return (
    <>
      <div className='flex items-center gap-3 p-4 border-b border-border/50 bg-card'>
        <Identicon
          className='rounded-full border border-border/50'
          seed={seed}
          size={36}
        />
        <div className='flex flex-col min-w-0'>
          <span className='text-sm font-bold text-foreground truncate'>
            {profile.first_name || "User"}
          </span>
          <span className='text-xs text-muted-foreground truncate'>
            {profile.email}
          </span>
        </div>
      </div>

      <div className='p-2 flex flex-col gap-1'>
        <Link
          href='/account/settings'
          onClick={onClose}
          className='flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-muted transition-colors text-sm font-medium text-foreground'
        >
          <IconSettings className='h-4 w-4 text-muted-foreground' /> Settings
        </Link>
        <ThemeToggle variant='menuRow' />
        <div className='h-px bg-border/50 my-1 mx-2' />
        <button
          onClick={handleSignOutClick}
          className='flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-destructive/10 text-destructive transition-colors text-sm font-medium w-full text-left'
        >
          <IconLogout className='h-4 w-4' /> Sign Out
        </button>
      </div>
    </>
  )
}

export type UserAnchorProps = {
  profile: PublicProfilesRow
}

export function SpatialUserAnchor({ profile }: UserAnchorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const anchorRef = useRef<HTMLDivElement>(null)

  useDismiss({
    isOpen,
    onClose: () => {
      setIsOpen(false)
    },
    lockScroll: false,
    containerRef: anchorRef,
  })

  const handleToggle = useCallback(() => {
    setIsOpen(prev => !prev)
  }, [])

  const handleClose = useCallback(() => {
    setIsOpen(false)
  }, [])

  return (
    <div
      className='fixed top-4 right-4 md:top-auto md:bottom-6 md:left-6 md:right-auto z-50'
      ref={anchorRef}
    >
      <GlassDock className='rounded-full !p-1 flex items-center justify-center'>
        <button
          onClick={handleToggle}
          className='flex h-8 w-8 items-center justify-center rounded-full overflow-hidden transition-transform duration-150 active:scale-95 outline-none focus-visible:ring-0'
          aria-label='User profile anchor'
          aria-expanded={isOpen}
        >
          <Identicon seed={profile.id} size={32} />
        </button>
      </GlassDock>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            variants={popoverVariants}
            initial='hidden'
            animate='visible'
            exit='exit'
            transition={springTransition}
            className='absolute top-12 right-0 md:top-auto md:bottom-14 md:left-0 md:right-auto origin-top-right md:origin-bottom-left w-64 bg-card/95 backdrop-blur-xl border border-border/50 rounded-2xl overflow-hidden shadow-2xl z-50'
          >
            <UserDropdownMenu profile={profile} onClose={handleClose} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
