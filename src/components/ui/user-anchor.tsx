"use client"

import { toastManager } from "@components/ui/toast"
import type { PublicProfilesRow } from "@schemas/supazod"
import { Avatar, AvatarFallback, AvatarImage } from "@components/ui/avatar"
import {
  Popover,
  PopoverClose,
  PopoverPopup,
  PopoverTrigger,
} from "@components/ui/popover"
import { ThemeToggle } from "@components/ui/theme-toggle"
import { createClient } from "@lib/supabase/client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback } from "react"
import { TbLogout, TbSettings } from "react-icons/tb"

function initials(profile: PublicProfilesRow): string {
  const name = profile.first_name?.trim()
  if (name) {
    const parts = name.split(/\s+/)
    return (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")
  }
  return (profile.email?.[0] ?? "U").toUpperCase()
}

export type UserAnchorProps = {
  profile: PublicProfilesRow
}

/**
 * The account-area user identity + menu, on coss Avatar + Popover. The trigger
 * is the user's avatar (image with initials fallback); the popup holds the
 * profile summary, settings, theme toggle, and sign-out. Replaces the legacy
 * GlassDock + Identicon + AnimatePresence user-anchor.
 */
export function SpatialUserAnchor({ profile }: UserAnchorProps) {
  const router = useRouter()

  const handleSignOut = useCallback(async () => {
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      router.push("/")
      router.refresh()
    } catch (err) {
      console.error("Sign-out failed:", err)
      toastManager.add({
        type: "error",
        title: "Sign out failed",
        description:
          err instanceof Error
            ? err.message
            : "Please check your connection and try again.",
      })
    }
  }, [router])

  return (
    <div className='fixed top-4 right-4 md:top-auto md:bottom-6 md:left-6 md:right-auto z-50'>
      <Popover>
        <PopoverTrigger
          aria-label='User profile menu'
          className='rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring'
        >
          <Avatar>
            <AvatarImage
              alt={profile.first_name ?? "User"}
              src={profile.avatar_url ?? undefined}
            />
            <AvatarFallback>{initials(profile)}</AvatarFallback>
          </Avatar>
        </PopoverTrigger>

        <PopoverPopup className='w-64'>
          {/* Profile summary */}
          <div className='flex items-center gap-3 border-b border-border/50 p-4'>
            <Avatar>
              <AvatarImage
                alt={profile.first_name ?? "User"}
                src={profile.avatar_url ?? undefined}
              />
              <AvatarFallback>{initials(profile)}</AvatarFallback>
            </Avatar>
            <div className='flex min-w-0 flex-col'>
              <span className='truncate text-sm font-bold text-foreground'>
                {profile.first_name || "User"}
              </span>
              <span className='truncate text-xs text-muted-foreground'>
                {profile.email}
              </span>
            </div>
          </div>

          {/* Menu */}
          <div className='flex flex-col gap-1 p-2'>
            <PopoverClose
              render={
                <Link
                  href='/account/settings'
                  className='flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted'
                />
              }
            >
              <TbSettings className='h-4 w-4 text-muted-foreground' /> Settings
            </PopoverClose>
            <ThemeToggle variant='menuRow' />
            <div className='mx-2 my-1 h-px bg-border/50' />
            <PopoverClose
              render={
                <button
                  onClick={() => void handleSignOut()}
                  className='flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10'
                />
              }
            >
              <TbLogout className='h-4 w-4' /> Sign Out
            </PopoverClose>
          </div>
        </PopoverPopup>
      </Popover>
    </div>
  )
}
