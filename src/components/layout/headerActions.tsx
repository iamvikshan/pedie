'use client'

import { useAuth } from '@components/auth/authProvider'
import { UserMenu } from '@components/auth/userMenu'
import { ThemeToggle } from '@components/ui/themeToggle'
import { useCartStore } from '@lib/cart/store'
import { ErrorBoundary } from '@components/ui/errorBoundary'
import type { UserRole } from '@lib/auth/roles'
import Link from 'next/link'
import {
  TbArrowsExchange,
  TbShoppingCart,
  TbTool,
  TbUser,
} from 'react-icons/tb'

export function HeaderActions() {
  const { user, loading, profile } = useAuth()
  const itemCount = useCartStore(s => s.getItemCount())
  const openCart = useCartStore(s => s.openCart)

  return (
    <div className='ml-auto flex items-center gap-1'>
      {/* Trade In */}
      <Link
        href='/trade-in'
        className='hidden lg:flex flex-col items-center rounded-xl px-3 py-1.5 text-ink hover:text-primary hover:bg-surface-variant transition-colors'
        aria-label='Trade In'
      >
        <TbArrowsExchange className='h-5 w-5' />
        <span className='text-[10px] font-medium leading-tight mt-0.5'>
          Trade In
        </span>
      </Link>

      {/* Repairs */}
      <Link
        href='/repairs'
        className='hidden lg:flex flex-col items-center rounded-xl px-3 py-1.5 text-ink hover:text-primary hover:bg-surface-variant transition-colors'
        aria-label='Repairs'
      >
        <TbTool className='h-5 w-5' />
        <span className='text-[10px] font-medium leading-tight mt-0.5'>
          Repairs
        </span>
      </Link>

      {/* Cart Button (Triggers Drawer) */}
      <button
        onClick={openCart}
        className='relative flex flex-col items-center rounded-xl px-3 py-1.5 text-ink hover:text-primary hover:bg-surface-variant transition-colors'
        aria-label='Open Cart'
      >
        <TbShoppingCart className='h-5 w-5' />
        {itemCount > 0 && (
          <span className='absolute top-0 right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-bold text-surface shadow-sm'>
            {itemCount > 99 ? '99+' : itemCount}
          </span>
        )}
        <span className='hidden lg:inline text-[10px] font-medium leading-tight mt-0.5'>
          Cart
        </span>
      </button>

      {/* User section - STRICTLY DESKTOP ONLY */}
      {loading ? (
        <div className='hidden lg:block h-8 w-8 rounded-full bg-surface-variant animate-pulse ml-2' />
      ) : user ? (
        <div className='hidden lg:block ml-2'>
          <ErrorBoundary
            fallback={
              <div className='flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-white border border-border/50 shadow-sm'>
                ?
              </div>
            }
          >
            <UserMenu
              userId={user.id}
              userName={
                profile?.full_name ||
                user.user_metadata?.full_name ||
                user.user_metadata?.name ||
                null
              }
              avatarUrl={
                profile?.avatar_url ||
                user.user_metadata?.avatar_url ||
                user.user_metadata?.picture ||
                null
              }
              role={profile?.role as UserRole | undefined}
            />
          </ErrorBoundary>
        </div>
      ) : (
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
      )}

      {/* Theme toggle — desktop only */}
      <div className='hidden lg:block ml-1'>
        <ThemeToggle />
      </div>
    </div>
  )
}
