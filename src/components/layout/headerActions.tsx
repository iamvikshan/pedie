'use client'

import { ThemeToggle } from '@components/ui/themeToggle'
import { useBagStore } from '@lib/bag/store'
import { Button } from '@components/ui/button'
import { TbArrowsExchange, TbShoppingBag, TbTool } from 'react-icons/tb'
import { UserEntryLink } from '@components/auth/userEntryLink'

export function HeaderActions() {
  const itemCount = useBagStore(s => s.getItemCount())
  const openBag = useBagStore(s => s.openBag)

  return (
    <div className='ml-auto flex items-center gap-1'>
      {/* Trade In */}
      <Button
        href='/trade-in'
        direction='col'
        shape='rounded'
        variant='ghost'
        className='hidden lg:flex text-ink hover:text-primary !h-auto px-3 py-1.5'
        aria-label='Trade In'
      >
        <TbArrowsExchange className='h-5 w-5' />
        <span className='text-[10px] font-medium leading-tight mt-0.5'>
          Trade In
        </span>
      </Button>

      {/* Repairs */}
      <Button
        href='/repairs'
        direction='col'
        shape='rounded'
        variant='ghost'
        className='hidden lg:flex text-ink hover:text-primary !h-auto px-3 py-1.5'
        aria-label='Repairs'
      >
        <TbTool className='h-5 w-5' />
        <span className='text-[10px] font-medium leading-tight mt-0.5'>
          Repairs
        </span>
      </Button>

      {/* Bag Button (Triggers Drawer) */}
      <Button
        onClick={openBag}
        direction='col'
        shape='rounded'
        variant='ghost'
        className='relative text-ink hover:text-primary !h-auto px-3 py-1.5'
        aria-label='Open Bag'
      >
        <TbShoppingBag className='h-5 w-5' />
        {itemCount > 0 && (
          <span className='absolute top-0 right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-bold text-surface shadow-sm z-10'>
            {itemCount > 99 ? '99+' : itemCount}
          </span>
        )}
        <span className='hidden lg:inline text-[10px] font-medium leading-tight mt-0.5'>
          Bag
        </span>
      </Button>

      {/* User section - STRICTLY DESKTOP ONLY */}
      <UserEntryLink variant='desktop' />

      {/* Theme toggle — desktop only */}
      <div className='hidden lg:block ml-1'>
        <ThemeToggle />
      </div>
    </div>
  )
}
