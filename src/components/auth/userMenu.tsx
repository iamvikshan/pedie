'use client'

import { createClient } from '@lib/supabase/client'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  TbDashboard,
  TbHeart,
  TbLogout,
  TbPackage,
  TbUser,
} from 'react-icons/tb'
import { isStaffRole, type UserRole } from '@lib/auth/roles'
import { GlassPopout } from '@components/ui/glassPopout'

interface UserMenuProps {
  userName: string | null
  avatarUrl: string | null
  role: UserRole | null | undefined
}

export function UserMenu({ userName, avatarUrl, role }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [imgError, setImgError] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const router = useRouter()

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      // If the target element was unmounted or detached during React rendering,
      // ignore the click to prevent premature menu closure on fast interactions.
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

  function getMenuItems(): HTMLElement[] {
    if (!menuRef.current) return []
    return Array.from(
      menuRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]')
    )
  }

  // Focus first menu item on open
  useEffect(() => {
    if (isOpen) {
      const items = getMenuItems()
      items[0]?.focus()
    }
  }, [isOpen])

  function handleMenuKeyDown(e: React.KeyboardEvent) {
    const items = getMenuItems()
    const currentIndex = items.indexOf(e.target as HTMLElement)

    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault()
        const next = currentIndex < items.length - 1 ? currentIndex + 1 : 0
        items[next]?.focus()
        break
      }
      case 'ArrowUp': {
        e.preventDefault()
        const prev = currentIndex > 0 ? currentIndex - 1 : items.length - 1
        items[prev]?.focus()
        break
      }
      case 'Home': {
        e.preventDefault()
        items[0]?.focus()
        break
      }
      case 'End': {
        e.preventDefault()
        items[items.length - 1]?.focus()
        break
      }
      case 'Escape': {
        e.preventDefault()
        setIsOpen(false)
        triggerRef.current?.focus()
        break
      }
      case 'Tab': {
        setIsOpen(false)
        break
      }
    }
  }

  const [signOutError, setSignOutError] = useState(false)

  const handleSignOut = async () => {
    try {
      setSignOutError(false)
      const supabase = createClient()
      await supabase.auth.signOut()
      setIsOpen(false)
      router.push('/')
      router.refresh()
    } catch (err) {
      console.error('Sign-out failed:', err)
      setSignOutError(true)
    }
  }

  const initials = (() => {
    const trimmed = userName?.trim()
    if (!trimmed) return '?'
    return (
      trimmed
        .split(/\s+/)
        .filter(Boolean)
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2) || '?'
    )
  })()

  const getRoleRingClass = () => {
    switch (role) {
      case 'admin':
        return 'border-2 border-badge-premium/70 shadow-sm shadow-purple-500/20'
      case 'editor':
        return 'border-2 border-badge-good/70 shadow-sm shadow-blue-500/20'
      case 'support':
        return 'border-2 border-primary/70 shadow-sm shadow-green-500/20'
      default:
        return 'border border-border/50'
    }
  }

  const getRoleBadge = () => {
    switch (role) {
      case 'admin':
        return (
          <span className='ml-2 inline-flex items-center rounded-full bg-badge-premium/10 px-2 py-0.5 text-xs font-semibold text-badge-premium'>
            Admin
          </span>
        )
      case 'editor':
        return (
          <span className='ml-2 inline-flex items-center rounded-full bg-badge-good/10 px-2 py-0.5 text-xs font-semibold text-badge-good'>
            Editor
          </span>
        )
      case 'support':
        return (
          <span className='ml-2 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary'>
            Support
          </span>
        )
      default:
        return null
    }
  }

  return (
    <div className='relative' ref={menuRef}>
      <button
        ref={triggerRef}
        onClick={() => setIsOpen(!isOpen)}
        className='flex items-center justify-center p-0.5 rounded-full hover:bg-surface-variant transition-all duration-150 active:scale-95'
        aria-label='User menu'
        aria-haspopup='menu'
        aria-expanded={isOpen}
      >
        <div
          className={`relative flex h-8 w-8 items-center justify-center rounded-full overflow-hidden ${getRoleRingClass()}`}
        >
          {!imgError &&
          avatarUrl &&
          typeof avatarUrl === 'string' &&
          avatarUrl.startsWith('http') ? (
            <Image
              src={avatarUrl}
              alt='Your profile picture'
              width={32}
              height={32}
              className='h-full w-full object-cover'
              onError={() => setImgError(true)}
            />
          ) : (
            <div className='flex h-full w-full items-center justify-center bg-primary/10 text-primary'>
              {initials !== '?' ? (
                <span className='text-xs font-bold'>{initials}</span>
              ) : (
                <TbUser className='h-4 w-4' />
              )}
            </div>
          )}
        </div>
      </button>

      <GlassPopout
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        className='right-0 mt-2 w-56 py-1'
      >
        <div onKeyDown={handleMenuKeyDown}>
          <div className='px-4 py-2 border-b border-border flex items-center justify-between'>
            <p className='text-sm font-medium text-ink truncate max-w-[120px]'>
              {userName || 'User'}
            </p>
            {getRoleBadge()}
          </div>

          <Link
            href='/account'
            onClick={() => setIsOpen(false)}
            className='flex items-center gap-3 px-4 py-2 text-sm text-ink hover:bg-surface-variant transition-colors'
            role='menuitem'
            tabIndex={-1}
          >
            <TbUser className='h-4 w-4 text-ink-muted' />
            My Account
          </Link>
          <Link
            href='/account/orders'
            onClick={() => setIsOpen(false)}
            className='flex items-center gap-3 px-4 py-2 text-sm text-ink hover:bg-surface-variant transition-colors'
            role='menuitem'
            tabIndex={-1}
          >
            <TbPackage className='h-4 w-4 text-ink-muted' />
            My Orders
          </Link>
          <Link
            href='/account/wishlist'
            onClick={() => setIsOpen(false)}
            className='flex items-center gap-3 px-4 py-2 text-sm text-ink hover:bg-surface-variant transition-colors'
            role='menuitem'
            tabIndex={-1}
          >
            <TbHeart className='h-4 w-4 text-ink-muted' />
            Wishlist
          </Link>

          {isStaffRole(role) && (
            <>
              <div className='border-t border-border my-1' />
              <Link
                href='/admin'
                onClick={() => setIsOpen(false)}
                className='flex items-center gap-3 px-4 py-2 text-sm text-primary font-medium hover:bg-surface-variant transition-colors'
                role='menuitem'
                tabIndex={-1}
              >
                <TbDashboard className='h-4 w-4' />
                Admin Dashboard
              </Link>
            </>
          )}

          <div className='border-t border-border my-1' />
          {signOutError && (
            <p className='px-4 py-1 text-xs text-error'>
              Unable to sign out. Please try again.
            </p>
          )}
          <button
            onClick={handleSignOut}
            className='flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-error hover:bg-surface-variant transition-colors'
            role='menuitem'
            tabIndex={-1}
          >
            <TbLogout className='h-4 w-4' />
            Sign Out
          </button>
        </div>
      </GlassPopout>
    </div>
  )
}
