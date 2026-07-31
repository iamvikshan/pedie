"use client"

import { UserEntryLink } from "@/app/(store)/_components/user-entry-link"
import { useBagStore } from "@/store/bagStore"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { ThemeToggle } from "@components/ui/theme-toggle"
import {
  IconArrowsExchange,
  IconShoppingBag,
  IconTool,
} from "@tabler/icons-react"

export function HeaderActions({ itemCount }: { itemCount: number }) {
  const openBagDrawer = useBagStore(s => s.openBagDrawer)

  return (
    <div className='ml-auto flex items-center gap-1'>
      {/* Trade In */}
      <Link
        href='/trade-in'
        className={cn(
          buttonVariants({ variant: "ghost" }),
          "hidden lg:flex flex-col items-center justify-center text-foreground hover:text-primary !h-auto px-3 py-1.5",
        )}
        aria-label='Trade In'
      >
        <IconArrowsExchange className='size-5' />
        <span className='text-[10px] font-medium leading-tight mt-0.5'>
          Trade In
        </span>
      </Link>

      {/* Repairs */}
      <Link
        href='/repairs'
        className={cn(
          buttonVariants({ variant: "ghost" }),
          "hidden lg:flex flex-col items-center justify-center text-foreground hover:text-primary !h-auto px-3 py-1.5",
        )}
        aria-label='Repairs'
      >
        <IconTool className='size-5' />
        <span className='text-[10px] font-medium leading-tight mt-0.5'>
          Repairs
        </span>
      </Link>

      {/* Drawer Toggle Button */}
      <Button
        onClick={openBagDrawer}
        variant='ghost'
        className='relative flex flex-col items-center justify-center text-foreground hover:text-primary !h-auto px-3 py-1.5'
        aria-label='Open Bag'
      >
        <IconShoppingBag className='size-5' />
        {itemCount > 0 && (
          <span className='absolute top-0 right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground shadow-xs z-10'>
            {itemCount > 99 ? "99+" : itemCount}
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
