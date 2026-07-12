"use client"

import { UserEntryLink } from "@/app/(store)/_components/user-entry-link"
import { useActiveOrderStore } from "@/store/activeOrderStore"
import { Button } from "@components/ui/button"
import { ThemeToggle } from "@components/ui/theme-toggle"
import { TbArrowsExchange, TbShoppingBag, TbTool } from "react-icons/tb"

export function HeaderActions({ itemCount }: { itemCount: number }) {
  const openActiveOrderDrawer = useActiveOrderStore(
    s => s.openActiveOrderDrawer,
  )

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

      {/* Drawer Toggle Button */}
      <Button
        onClick={openActiveOrderDrawer}
        direction='col'
        shape='rounded'
        variant='ghost'
        className='relative text-ink hover:text-primary !h-auto px-3 py-1.5'
        aria-label='Open Active Order'
      >
        <TbShoppingBag className='h-5 w-5' />
        {itemCount > 0 && (
          <span className='absolute top-0 right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-bold text-surface shadow-sm z-10'>
            {itemCount > 99 ? "99+" : itemCount}
          </span>
        )}
        <span className='hidden lg:inline text-[10px] font-medium leading-tight mt-0.5'>
          Order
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
