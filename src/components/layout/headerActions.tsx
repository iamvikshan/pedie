'use client'

import { ThemeToggle } from '@components/ui/themeToggle'
import { useBagStore } from '@lib/bag/store'
import Link from 'next/link'
import { TbArrowsExchange, TbShoppingBag, TbTool } from 'react-icons/tb'
import { UserEntryLink } from '@components/auth/userEntryLink'

export function HeaderActions() {
  const itemCount = useBagStore(s => s.getItemCount())
  const openBag = useBagStore(s => s.openBag)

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

      {/* Bag Button (Triggers Drawer) */}
      <button
        onClick={openBag}
        className='relative flex flex-col items-center rounded-xl px-3 py-1.5 text-ink hover:text-primary hover:bg-surface-variant transition-colors'
        aria-label='Open Bag'
      >
        <TbShoppingBag className='h-5 w-5' />
        {itemCount > 0 && (
          <span className='absolute top-0 right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-bold text-surface shadow-sm'>
            {itemCount > 99 ? '99+' : itemCount}
          </span>
        )}
        <span className='hidden lg:inline text-[10px] font-medium leading-tight mt-0.5'>
          Bag
        </span>
      </button>

      {/* User section - STRICTLY DESKTOP ONLY */}
      <UserEntryLink variant='desktop' />

      {/* Theme toggle — desktop only */}
      <div className='hidden lg:block ml-1'>
        <ThemeToggle />
      </div>
    </div>
  )
}
