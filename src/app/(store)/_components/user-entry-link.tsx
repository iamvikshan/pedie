"use client"

import React from "react"
import Link from "next/link"
import { TbUser } from "react-icons/tb"
import { config } from "@/config"
import { useAuth } from "@/providers/auth-provider"
import { Identicon } from "@components/ui/identicon"

type UserEntryLinkProps = {
  variant: "desktop" | "mobile"
  onClick?: () => void
}

export function UserEntryLink({ variant, onClick }: UserEntryLinkProps) {
  const { user, loading, profile } = useAuth()

  if (config.authDisabled) {
    return null
  }

  if (loading) {
    if (variant === "desktop") {
      return (
        <div className='hidden lg:block h-8 w-8 rounded-full bg-surface-variant animate-pulse ml-2' />
      )
    }
    return (
      <div className='h-12 w-48 animate-pulse rounded-full bg-surface-variant' />
    )
  }

  if (!user) {
    if (variant === "desktop") {
      return (
        <Link
          href='/auth'
          className='hidden lg:flex flex-col items-center rounded-xl px-3 py-1.5 text-ink hover:text-primary hover:bg-surface-variant transition-colors ml-1'
          aria-label='Sign In'
        >
          <TbUser className='h-5 w-5' />
          <span className='hidden lg:inline text-[10px] font-medium leading-tight mt-0.5'>
            Sign In
          </span>
        </Link>
      )
    }
    return (
      <Link
        href='/auth'
        className='flex items-center gap-3 text-lg font-bold text-ink'
        {...(onClick ? { onClick } : {})}
      >
        <div className='flex h-12 w-12 items-center justify-center rounded-full bg-surface-variant text-ink'>
          <TbUser className='h-6 w-6' />
        </div>
        Sign In
      </Link>
    )
  }

  const getFallbackName = (
    firstName: string | null | undefined,
    userId: string | undefined,
  ): string => {
    if (firstName && firstName.trim() !== "") return firstName.trim()
    if (userId && userId.trim() !== "") return userId.trim()
    return "My Account"
  }

  const seed = getFallbackName(profile?.first_name, user.id)
  const displayName = getFallbackName(profile?.first_name, user.id)

  if (variant === "desktop") {
    return (
      <Link
        href='/account'
        className='hidden lg:flex flex-col items-center justify-center rounded-full hover:bg-surface-variant transition-all duration-150 active:scale-95 ml-2'
        aria-label='Account'
      >
        <div className='rounded-full overflow-hidden flex items-center justify-center border border-border/50 shadow-sm'>
          <Identicon seed={seed} size={32} />
        </div>
      </Link>
    )
  }

  return (
    <Link
      href='/account'
      className='flex items-center gap-3 text-lg font-bold text-ink'
      {...(onClick ? { onClick } : {})}
    >
      <div className='flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary'>
        <Identicon seed={seed} size={24} />
      </div>
      {displayName}
    </Link>
  )
}
